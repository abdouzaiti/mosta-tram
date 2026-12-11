import * as THREE from 'three';
import { LANE_POSITIONS, PowerUpType } from './GameState';
import { ObstacleKind } from './ObstacleManager';
import { roadCenterXAt, terrainHeightAt } from '../world/MostaWorld';
import { createIzemCanMesh } from '../world/IzemCanModel';

export interface ActivePowerUpPickup {
  type: PowerUpType;
  lane: number;
  z: number;
  active: boolean;
  mesh: THREE.Group;
}

const COLORS: Record<PowerUpType, number> = {
  magnet: 0xf43f5e,
  shield: 0x10b981, // Izem Mojito
  boost: 0x38bdf8,  // Izem Bayda
  multiplier: 0xf59e0b, // Izem Kahla
  hoverboard: 0x8b5cf6,
};

interface SharedPowerUpAssets {
  haloGeo: THREE.TorusGeometry;
  geos: Partial<Record<PowerUpType, THREE.BufferGeometry>>;
  coreMats: Partial<Record<PowerUpType, THREE.MeshStandardMaterial>>;
  ringMats: Partial<Record<PowerUpType, THREE.MeshStandardMaterial>>;
}

let sharedAssets: SharedPowerUpAssets | null = null;

function getSharedPowerUpAssets(): SharedPowerUpAssets {
  if (sharedAssets) return sharedAssets;

  const geos: Partial<Record<PowerUpType, THREE.BufferGeometry>> = {
    magnet: new THREE.TorusGeometry(0.42, 0.12, 8, 16, Math.PI),
    hoverboard: new THREE.BoxGeometry(0.4, 0.1, 0.95),
  };

  const coreMats: Partial<Record<PowerUpType, THREE.MeshStandardMaterial>> = {};
  const ringMats: Partial<Record<PowerUpType, THREE.MeshStandardMaterial>> = {};
  (Object.keys(COLORS) as PowerUpType[]).forEach((t) => {
    const color = COLORS[t];
    coreMats[t] = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.85,
      roughness: 0.2,
      metalness: 0.4,
    });
    ringMats[t] = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: color,
      emissiveIntensity: 0.5,
      roughness: 0.2,
    });
  });

  sharedAssets = {
    haloGeo: new THREE.TorusGeometry(0.68, 0.04, 6, 20),
    geos,
    coreMats,
    ringMats,
  };
  return sharedAssets;
}

function createPowerUpMesh(type: PowerUpType): THREE.Group {
  if (type === 'magnet' || type === 'boost' || type === 'shield' || type === 'multiplier') {
    return createIzemCanMesh(type);
  }

  const assets = getSharedPowerUpAssets();
  const g = new THREE.Group();
  const geo = assets.geos[type] || new THREE.SphereGeometry(0.4, 12, 12);
  const coreMat = assets.coreMats[type] || new THREE.MeshStandardMaterial();
  const core = new THREE.Mesh(geo, coreMat);
  if (type === 'hoverboard') {
    core.rotation.z = 0.25;
  }
  const ringMat = assets.ringMats[type] || new THREE.MeshStandardMaterial();
  const halo = new THREE.Mesh(assets.haloGeo, ringMat);
  g.add(core, halo);
  return g;
}

export class PowerUpManager {
  public readonly container = new THREE.Group();
  private pickups: ActivePowerUpPickup[] = [];
  private pools = new Map<PowerUpType, THREE.Group[]>();
  private nextSpawnZ = -110;

  constructor() {
    // Pre-warm 1 mesh per power-up type so first spawn has zero shader hitch
    (Object.keys(COLORS) as PowerUpType[]).forEach((type) => {
      this.pools.set(type, [createPowerUpMesh(type)]);
    });
  }

  private acquireMesh(type: PowerUpType): THREE.Group {
    const pool = this.pools.get(type);
    if (pool && pool.length > 0) {
      const m = pool.pop()!;
      m.visible = true;
      m.rotation.set(0, 0, 0);
      return m;
    }
    return createPowerUpMesh(type);
  }

  private releaseMesh(type: PowerUpType, mesh: THREE.Group) {
    this.container.remove(mesh);
    let pool = this.pools.get(type);
    if (!pool) {
      pool = [];
      this.pools.set(type, pool);
    }
    pool.push(mesh);
  }

  public reset() {
    for (const p of this.pickups) {
      this.releaseMesh(p.type, p.mesh);
    }
    this.pickups = [];
    this.nextSpawnZ = -95;
  }

  public trySpawnNearRow(rowZ: number, occupiedLanes: Map<number, ObstacleKind>) {
    if (rowZ > this.nextSpawnZ) return;

    const openLanes = [0, 1, 2].filter((l) => !occupiedLanes.has(l));
    if (openLanes.length === 0) return;

    const lane = openLanes[Math.floor(Math.random() * openLanes.length)];
    const types: PowerUpType[] = ['magnet', 'shield', 'boost', 'multiplier', 'hoverboard'];
    const type = types[Math.floor(Math.random() * types.length)];

    const mesh = this.acquireMesh(type);
    const z = rowZ - 12;
    mesh.position.set(roadCenterXAt(z) + LANE_POSITIONS[lane], terrainHeightAt(z) + 1.25, z);
    this.container.add(mesh);
    this.pickups.push({ type, lane, z, active: true, mesh });

    this.nextSpawnZ = rowZ - (105 + Math.random() * 75);
  }

  public update(
    dt: number,
    elapsed: number,
    playerX: number,
    playerY: number,
    playerZ: number,
    onCollect: (type: PowerUpType) => void
  ) {
    const playerWorldY = terrainHeightAt(playerZ) + playerY + 0.95;

    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      if (!p.active || p.z > playerZ + 12) {
        this.releaseMesh(p.type, p.mesh);
        this.pickups.splice(i, 1);
        continue;
      }

      const py = terrainHeightAt(p.z) + 1.2 + Math.sin(elapsed * 4.5 + p.z) * 0.22;
      const localX = LANE_POSITIONS[p.lane];
      p.mesh.position.set(roadCenterXAt(p.z) + localX, py, p.z);
      p.mesh.rotation.y += dt * 2.6;

      const dx = playerX - localX;
      const dy = playerWorldY - py;
      const dz = playerZ - p.z;
      if (dx * dx + dy * dy + dz * dz < 1.35 * 1.35) {
        p.active = false;
        this.releaseMesh(p.type, p.mesh);
        this.pickups.splice(i, 1);
        onCollect(p.type);
      }
    }
  }

  public dispose() {
    this.reset();
    this.pools.clear();
  }
}
