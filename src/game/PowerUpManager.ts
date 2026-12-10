import * as THREE from 'three';
import { LANE_POSITIONS, PowerUpType } from './GameState';
import { ObstacleKind } from './ObstacleManager';
import { terrainHeightAt } from '../world/MostaWorld';

export interface ActivePowerUpPickup {
  type: PowerUpType;
  lane: number;
  z: number;
  active: boolean;
  mesh: THREE.Group;
}

const COLORS: Record<PowerUpType, number> = {
  magnet: 0xf43f5e,
  shield: 0x0ea5e9,
  boost: 0xf59e0b,
  multiplier: 0x10b981,
  hoverboard: 0x8b5cf6,
};

function createPowerUpMesh(type: PowerUpType): THREE.Group {
  const g = new THREE.Group();
  const color = COLORS[type];
  const coreMat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.85,
    roughness: 0.2,
    metalness: 0.4,
  });
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: color,
    emissiveIntensity: 0.5,
    roughness: 0.2,
  });

  if (type === 'magnet') {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.12, 8, 16, Math.PI), coreMat);
    g.add(arc);
  } else if (type === 'shield') {
    const shield = new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 0), coreMat);
    g.add(shield);
  } else if (type === 'boost') {
    const bolt = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.9, 6), coreMat);
    g.add(bolt);
  } else if (type === 'multiplier') {
    const star = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), coreMat);
    g.add(star);
  } else {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, 0.95), coreMat);
    deck.rotation.z = 0.25;
    g.add(deck);
  }

  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.04, 6, 20), ringMat);
  g.add(halo);
  return g;
}

export class PowerUpManager {
  public readonly container = new THREE.Group();
  private pickups: ActivePowerUpPickup[] = [];
  private nextSpawnZ = -110;

  public reset() {
    for (const p of this.pickups) {
      this.container.remove(p.mesh);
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

    const mesh = createPowerUpMesh(type);
    const z = rowZ - 12;
    mesh.position.set(LANE_POSITIONS[lane], terrainHeightAt(z) + 1.25, z);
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
        this.container.remove(p.mesh);
        this.pickups.splice(i, 1);
        continue;
      }

      const py = terrainHeightAt(p.z) + 1.2 + Math.sin(elapsed * 4.5 + p.z) * 0.22;
      p.mesh.position.set(LANE_POSITIONS[p.lane], py, p.z);
      p.mesh.rotation.y += dt * 2.6;

      const dx = playerX - p.mesh.position.x;
      const dy = playerWorldY - py;
      const dz = playerZ - p.z;
      if (dx * dx + dy * dy + dz * dz < 1.35 * 1.35) {
        p.active = false;
        this.container.remove(p.mesh);
        this.pickups.splice(i, 1);
        onCollect(p.type);
      }
    }
  }
}
