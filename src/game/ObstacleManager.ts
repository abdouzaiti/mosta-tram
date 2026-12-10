import * as THREE from 'three';
import { audioManager } from './AudioManager';
import { LANE_POSITIONS } from './GameState';
import { bakeAndMergeGroup } from '../world/BuildingGenerator';
import {
  TOTAL_CYCLE_METERS,
  roadCenterXAt,
  roadCurveSlopeAt,
  terrainHeightAt,
  terrainSlopeAt,
} from '../world/MostaWorld';
import { createBlueTram, getTramMetrics, onTramModelReady } from '../world/TramModel';

export type ObstacleKind =
  | 'tram_static'
  | 'tram_ramp'
  | 'tram_moving'
  | 'low_barrier'
  | 'high_sign'
  | 'delivery_van'
  | 'cones'
  | 'rondpoint';

export interface ActiveObstacle {
  id: number;
  kind: ObstacleKind;
  lane: number;
  z: number;
  width: number;
  height: number;
  length: number;
  clearanceBottom: number; // >0 means slideable underneath
  walkableRoof: boolean;
  hasRamp: boolean;
  movingSpeed: number;
  bellPlayed: boolean;
  cleared: boolean;
  mesh: THREE.Group;
}

const obsMats = {
  post: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 }),
  red: new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.5 }),
  white: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 }),
  steel: new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.65 }),
  board: new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 }),
  amber: new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45 }),
  vanBody: new THREE.MeshPhysicalMaterial({
    color: 0xeef2f6,
    roughness: 0.24,
    metalness: 0.25,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.6,
  }),
  vanAccent: new THREE.MeshPhysicalMaterial({
    color: 0x0284c7,
    roughness: 0.28,
    metalness: 0.2,
    clearcoat: 0.9,
  }),
  vanTrim: new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72 }),
  vanGlass: new THREE.MeshPhysicalMaterial({
    color: 0x121d2b,
    roughness: 0.06,
    metalness: 0.65,
    clearcoat: 1.0,
    envMapIntensity: 1.9,
  }),
  tire: new THREE.MeshStandardMaterial({ color: 0x11151c, roughness: 0.88 }),
  rim: new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.22, metalness: 0.9 }),
  headlight: new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff3c4,
    emissiveIntensity: 2.6,
  }),
  taillight: new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xef4444,
    emissiveIntensity: 1.8,
  }),
  coneOrange: new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 }),
};

const protoCache = new Map<ObstacleKind, THREE.Group>();

function buildLowBarrierProto(): THREE.Group {
  const g = new THREE.Group();
  [-0.95, 0.95].forEach((x) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.0, 0.14), obsMats.post);
    leg.position.set(x, 0.5, 0);
    leg.castShadow = true;
    g.add(leg);
  });
  for (let i = 0; i < 5; i++) {
    const seg = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.34, 0.16),
      i % 2 === 0 ? obsMats.red : obsMats.white
    );
    seg.position.set(-0.84 + i * 0.42, 0.82, 0);
    seg.castShadow = true;
    g.add(seg);
  }
  return bakeAndMergeGroup(g);
}

function buildHighSignProto(): THREE.Group {
  const g = new THREE.Group();
  [-1.08, 1.08].forEach((x) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 3.0, 8), obsMats.steel);
    post.position.set(x, 1.5, 0);
    post.castShadow = true;
    g.add(post);
  });
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.45, 0.18), obsMats.board);
  signBoard.position.set(0, 2.15, 0);
  signBoard.castShadow = true;
  g.add(signBoard);

  const warningBar = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.24, 0.2), obsMats.amber);
  warningBar.position.set(0, 1.38, 0);
  g.add(warningBar);
  return bakeAndMergeGroup(g);
}

function buildDeliveryVanProto(): THREE.Group {
  const g = new THREE.Group();

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.34, 4.45), obsMats.vanTrim);
  chassis.position.set(0, 0.38, 0.15);
  g.add(chassis);

  const cargo = new THREE.Mesh(new THREE.BoxGeometry(1.94, 1.68, 3.05), obsMats.vanBody);
  cargo.position.set(0, 1.32, -0.55);
  cargo.castShadow = true;
  cargo.receiveShadow = true;
  g.add(cargo);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.97, 0.28, 3.07), obsMats.vanAccent);
  stripe.position.set(0, 0.86, -0.55);
  g.add(stripe);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.88, 1.36, 1.25), obsMats.vanBody);
  cab.position.set(0, 1.16, 1.56);
  cab.castShadow = true;
  g.add(cab);

  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.56, 0.68), obsMats.vanBody);
  hood.position.set(0, 0.78, 2.04);
  hood.rotation.x = 0.16;
  hood.castShadow = true;
  g.add(hood);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.72, 0.12), obsMats.vanGlass);
  windshield.position.set(0, 1.44, 1.98);
  windshield.rotation.x = -0.32;
  g.add(windshield);

  const sideWin = new THREE.Mesh(new THREE.BoxGeometry(1.91, 0.58, 0.85), obsMats.vanGlass);
  sideWin.position.set(0, 1.42, 1.42);
  g.add(sideWin);

  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.32, 0.12), obsMats.vanTrim);
  grille.position.set(0, 0.62, 2.34);
  g.add(grille);

  [-0.7, 0.7].forEach((hx) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.1), obsMats.headlight);
    hl.position.set(hx, 0.66, 2.34);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.36, 0.08), obsMats.taillight);
    tl.position.set(hx * 1.15, 0.92, -2.08);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.12), obsMats.vanTrim);
    mirror.position.set(hx * 1.48, 1.28, 1.72);
    g.add(hl, tl, mirror);
  });

  const rack = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.09, 2.4), obsMats.vanTrim);
  rack.position.set(0, 2.21, -0.55);
  g.add(rack);

  [
    [-0.95, 1.48],
    [0.95, 1.48],
    [-0.95, -1.22],
    [0.95, -1.22],
  ].forEach(([wx, wz]) => {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.25, 14), obsMats.tire);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(wx, 0.37, wz);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.27, 10), obsMats.rim);
    rim.rotation.z = Math.PI / 2;
    rim.position.set(wx, 0.37, wz);
    g.add(wheel, rim);
  });

  return bakeAndMergeGroup(g);
}

function buildConesProto(): THREE.Group {
  const g = new THREE.Group();
  [-0.75, 0, 0.75].forEach((cx) => {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.08, 0.48), obsMats.vanTrim);
    base.position.set(cx, 0.04, 0);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.78, 10), obsMats.coneOrange);
    cone.position.set(cx, 0.45, 0);
    cone.castShadow = true;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.16, 10), obsMats.white);
    band.position.set(cx, 0.48, 0);
    g.add(base, cone, band);
  });
  return bakeAndMergeGroup(g);
}

export class ObstacleManager {
  public readonly container = new THREE.Group();
  public active: ActiveObstacle[] = [];
  private pools = new Map<ObstacleKind, THREE.Group[]>();
  private nextId = 1;
  private spawnCursorZ = -58;
  private lastSpawnedRoundabout1Cycle = -1;
  private lastSpawnedRoundabout2Cycle = -1;
  private unsubTramReady: () => void;

  constructor() {
    this.warmPool();
    this.unsubTramReady = onTramModelReady(() => {
      const m = getTramMetrics();
      for (const obs of this.active) {
        if (obs.kind.startsWith('tram')) {
          obs.width = m.width;
          obs.height = m.roofHeight;
          obs.length = m.length;
        }
      }
    });
  }

  private warmPool() {
    const kinds: [ObstacleKind, number][] = [
      ['tram_static', 3],
      ['tram_ramp', 2],
      ['tram_moving', 3],
      ['low_barrier', 6],
      ['high_sign', 5],
      ['delivery_van', 4],
      ['cones', 5],
    ];
    for (const [kind, count] of kinds) {
      const list: THREE.Group[] = [];
      for (let i = 0; i < count; i++) {
        list.push(this.createMeshForKind(kind));
      }
      this.pools.set(kind, list);
    }
  }

  private getProto(kind: 'low_barrier' | 'high_sign' | 'delivery_van' | 'cones'): THREE.Group {
    let proto = protoCache.get(kind);
    if (!proto) {
      if (kind === 'low_barrier') proto = buildLowBarrierProto();
      else if (kind === 'high_sign') proto = buildHighSignProto();
      else if (kind === 'delivery_van') proto = buildDeliveryVanProto();
      else proto = buildConesProto();
      protoCache.set(kind, proto);
    }
    return proto.clone(true);
  }

  private createMeshForKind(kind: ObstacleKind): THREE.Group {
    switch (kind) {
      case 'tram_static':
        return createBlueTram({ withRamp: false }).group;
      case 'tram_ramp':
        return createBlueTram({ withRamp: true }).group;
      case 'tram_moving':
        return createBlueTram({ withRamp: false }).group;
      case 'low_barrier':
      case 'high_sign':
      case 'delivery_van':
      case 'cones':
        return this.getProto(kind);
      case 'rondpoint':
        return new THREE.Group();
    }
  }

  private acquireMesh(kind: ObstacleKind): THREE.Group {
    const pool = this.pools.get(kind) || [];
    const mesh = pool.length > 0 ? pool.pop()! : this.createMeshForKind(kind);
    mesh.visible = true;
    return mesh;
  }

  private releaseMesh(kind: ObstacleKind, mesh: THREE.Group) {
    mesh.visible = true;
    this.container.remove(mesh);
    const pool = this.pools.get(kind);
    if (pool) pool.push(mesh);
  }

  public reset(startZ = -58) {
    for (const obs of this.active) {
      this.releaseMesh(obs.kind, obs.mesh);
    }
    this.active = [];
    this.spawnCursorZ = startZ;
    this.lastSpawnedRoundabout1Cycle = -1;
    this.lastSpawnedRoundabout2Cycle = -1;
  }

  public spawnObstacle(
    kind: ObstacleKind,
    lane: number,
    z: number
  ): ActiveObstacle {
    const mesh = this.acquireMesh(kind);
    let width = 2.1;
    let height = 1.0;
    let length = 1.2;
    let clearanceBottom = 0;
    let walkableRoof = false;
    let hasRamp = false;
    let movingSpeed = 0;

    const tramMetrics = getTramMetrics();
    if (kind === 'tram_static') {
      width = tramMetrics.width;
      height = tramMetrics.roofHeight;
      length = tramMetrics.length;
      walkableRoof = true;
    } else if (kind === 'tram_ramp') {
      width = tramMetrics.width;
      height = tramMetrics.roofHeight;
      length = tramMetrics.length;
      walkableRoof = true;
      hasRamp = true;
    } else if (kind === 'tram_moving') {
      width = tramMetrics.width;
      height = tramMetrics.roofHeight;
      length = tramMetrics.length;
      walkableRoof = true;
      movingSpeed = 10.5;
    } else if (kind === 'low_barrier') {
      width = 2.0;
      height = 1.02;
      length = 0.6;
    } else if (kind === 'high_sign') {
      width = 2.25;
      height = 2.95;
      length = 0.7;
      clearanceBottom = 1.15;
    } else if (kind === 'delivery_van') {
      width = 1.95;
      height = 2.15;
      length = 4.4;
    } else if (kind === 'cones') {
      width = 2.0;
      height = 0.85;
      length = 0.7;
    } else if (kind === 'rondpoint') {
      width = 3.85;
      height = 3.8;
      length = 3.6;
    }

    const obs: ActiveObstacle = {
      id: this.nextId++,
      kind,
      lane,
      z,
      width,
      height,
      length,
      clearanceBottom,
      walkableRoof,
      hasRamp,
      movingSpeed,
      bellPlayed: false,
      cleared: false,
      mesh,
    };
    this.syncObstacleTransform(obs);
    this.container.add(mesh);
    this.active.push(obs);
    return obs;
  }

  private syncObstacleTransform(obs: ActiveObstacle) {
    const y = terrainHeightAt(obs.z);
    const slope = terrainSlopeAt(obs.z);
    const yaw = -Math.atan(roadCurveSlopeAt(obs.z));
    const wx = roadCenterXAt(obs.z) + LANE_POSITIONS[obs.lane] * Math.cos(yaw);
    obs.mesh.position.set(wx, y, obs.z);
    obs.mesh.rotation.set(Math.atan(slope), yaw, 0, 'YXZ');
  }

  private isLaneClearAheadForMovingTram(lane: number, spawnZ: number): boolean {
    for (const other of this.active) {
      if (other.cleared || other.lane !== lane) continue;
      // Ensure at least 55m of free track on the +Z approach side so a moving tram never collides with a static row
      if (other.z > spawnZ && other.z < spawnZ + 58) {
        return false;
      }
    }
    return true;
  }

  /**
   * Generates fair, varied obstacle rows ahead of the player and returns spawned row metadata
   * so CoinManager can place inviting coin trails & jump arcs over them.
   */
  public update(
    dt: number,
    playerZ: number,
    distanceMeters: number,
    onRowSpawned: (rowZ: number, occupiedLanes: Map<number, ObstacleKind>) => void
  ) {
    // Move oncoming trams toward +Z (only when within 115m and clear ahead in their lane) and recycle passed obstacles
    for (let i = this.active.length - 1; i >= 0; i--) {
      const obs = this.active[i];
      if (obs.movingSpeed > 0 && obs.z > playerZ - 115) {
        const nextZ = obs.z + obs.movingSpeed * dt;
        let blockedAhead = false;
        const obsFront = nextZ + obs.length * 0.5;

        for (const other of this.active) {
          if (other.id === obs.id || other.cleared || other.lane !== obs.lane) continue;
          const otherRear = other.z - other.length * 0.5;
          if (other.z > obs.z && obsFront + 3.5 >= otherRear) {
            blockedAhead = true;
            break;
          }
        }

        if (blockedAhead) {
          obs.movingSpeed = 0;
        } else {
          obs.z = nextZ;
          // Ring signature tram bell when approaching within 56m
          if (!obs.bellPlayed && obs.z - playerZ > -56 && obs.z < playerZ) {
            obs.bellPlayed = true;
            audioManager.playTramBell();
          }
        }
      }
      this.syncObstacleTransform(obs);

      // Recycle behind camera
      if (obs.z - obs.length / 2 > playerZ + 22) {
        this.releaseMesh(obs.kind, obs.mesh);
        this.active.splice(i, 1);
      }
    }

    // Spawn new obstacle rows up to 175m ahead
    const difficulty = THREE.MathUtils.clamp(distanceMeters / 1600, 0, 1);
    while (this.spawnCursorZ > playerZ - 175) {
      // Reserve clear roundabout passages at start (w = 530m) and end (w = 750m) of Sablettes
      const cursorCycle = Math.floor(Math.max(0, -this.spawnCursorZ) / TOTAL_CYCLE_METERS);
      const roundZ1 = -(cursorCycle * TOTAL_CYCLE_METERS + 530);
      if (this.spawnCursorZ <= roundZ1 + 34 && this.spawnCursorZ >= roundZ1 - 32) {
        if (cursorCycle > this.lastSpawnedRoundabout1Cycle) {
          this.lastSpawnedRoundabout1Cycle = cursorCycle;
          this.spawnObstacle('rondpoint', 1, roundZ1);
          onRowSpawned(roundZ1, new Map([[1, 'rondpoint']]));
        }
        this.spawnCursorZ = roundZ1 - 34;
        continue;
      }

      const roundZ2 = -(cursorCycle * TOTAL_CYCLE_METERS + 750);
      if (this.spawnCursorZ <= roundZ2 + 34 && this.spawnCursorZ >= roundZ2 - 32) {
        if (cursorCycle > this.lastSpawnedRoundabout2Cycle) {
          this.lastSpawnedRoundabout2Cycle = cursorCycle;
          this.spawnObstacle('rondpoint', 1, roundZ2);
          onRowSpawned(roundZ2, new Map([[1, 'rondpoint']]));
        }
        this.spawnCursorZ = roundZ2 - 34;
        continue;
      }

      // No tramways from start of Sablettes (w=506) through Corniche (770..1298) to end of Salamandre (1562)
      const cursorWrapped =
        ((Math.max(0, -this.spawnCursorZ) % TOTAL_CYCLE_METERS) + TOTAL_CYCLE_METERS) %
        TOTAL_CYCLE_METERS;
      const allowTrams = cursorWrapped < 486 || cursorWrapped > 1612;

      const rowMap = new Map<number, ObstacleKind>();
      const patternRoll = Math.random();

      if (allowTrams && patternRoll < 0.24) {
        // Signature Blue Tram showcase row (1 moving or static/ramp tram + optional passable obstacle)
        const tramLane = Math.floor(Math.random() * 3);
        const wantsMoving = Math.random() < 0.42;
        const canMove = wantsMoving && this.isLaneClearAheadForMovingTram(tramLane, this.spawnCursorZ);
        const tramKind: ObstacleKind = canMove
          ? 'tram_moving'
          : Math.random() < 0.55
          ? 'tram_ramp'
          : 'tram_static';
        this.spawnObstacle(tramKind, tramLane, this.spawnCursorZ);
        rowMap.set(tramLane, tramKind);

        // Optionally block a second lane with a jumpable/slideable obstacle (always leaving >=1 open lane)
        if (difficulty > 0.15 && Math.random() < 0.65) {
          const otherLanes = [0, 1, 2].filter((l) => l !== tramLane);
          const secondLane = otherLanes[Math.floor(Math.random() * otherLanes.length)];
          const secondKind: ObstacleKind =
            Math.random() < 0.5 ? 'low_barrier' : 'high_sign';
          this.spawnObstacle(secondKind, secondLane, this.spawnCursorZ + 2);
          rowMap.set(secondLane, secondKind);
        }
      } else if (patternRoll < 0.55) {
        // Two-lane urban obstacle row (at least 1 lane completely open)
        const openLane = Math.floor(Math.random() * 3);
        for (let l = 0; l < 3; l++) {
          if (l === openLane) continue;
          const r = Math.random();
          const kind: ObstacleKind =
            r < 0.34
              ? 'low_barrier'
              : r < 0.64
              ? 'high_sign'
              : r < 0.84
              ? 'delivery_van'
              : 'cones';
          this.spawnObstacle(kind, l, this.spawnCursorZ);
          rowMap.set(l, kind);
        }
      } else if (patternRoll < 0.8) {
        // Three-lane jump/slide hurdle row (EVERY lane is passable via jump or slide!)
        for (let l = 0; l < 3; l++) {
          const kind: ObstacleKind = Math.random() < 0.55 ? 'low_barrier' : 'high_sign';
          this.spawnObstacle(kind, l, this.spawnCursorZ);
          rowMap.set(l, kind);
        }
      } else {
        // Single delivery van or cones + wide coin run
        const lane = Math.floor(Math.random() * 3);
        const kind: ObstacleKind = Math.random() < 0.55 ? 'delivery_van' : 'cones';
        this.spawnObstacle(kind, lane, this.spawnCursorZ);
        rowMap.set(lane, kind);
      }

      onRowSpawned(this.spawnCursorZ, rowMap);

      // Spacing scales fairly from 38m down to 25m
      const baseGap = THREE.MathUtils.lerp(38, 25, difficulty);
      const extraTramRoom = [...rowMap.values()].some((k) => k.startsWith('tram')) ? 13 : 0;
      this.spawnCursorZ -= baseGap + extraTramRoom + Math.random() * 6;
    }
  }

  public dispose() {
    this.unsubTramReady();
    this.reset();
    this.pools.clear();
  }
}
