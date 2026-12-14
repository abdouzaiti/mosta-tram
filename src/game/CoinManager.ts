import * as THREE from 'three';
import { LANE_POSITIONS } from './GameState';
import { ObstacleKind } from './ObstacleManager';
import { TOTAL_CYCLE_METERS, TrackPose, terrainHeightAt, trackPoseAt } from '../world/MostaWorld';

interface CoinItem {
  active: boolean;
  parked: boolean;
  x: number;
  yOffset: number;
  z: number;
}

const MAX_COINS = 160;
const _dummy = new THREE.Object3D();

function createDecagonCoinGeometry(radius = 0.44, thickness = 0.1): THREE.BufferGeometry {
  const sides = 10;
  const halfT = thickness * 0.5;
  const cos18 = Math.cos(Math.PI / sides);
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];

  const verts: { x: number; y: number }[] = [];
  for (let k = 0; k < sides; k++) {
    const a = (k * Math.PI * 2) / sides;
    verts.push({ x: radius * Math.cos(a), y: radius * Math.sin(a) });
  }

  const uvScale = 0.494;
  let faceVertexCount = 0;

  // Front face (+Z)
  for (let k = 0; k < sides; k++) {
    const v1 = verts[k];
    const v2 = verts[(k + 1) % sides];
    positions.push(0, 0, halfT, v1.x, v1.y, halfT, v2.x, v2.y, halfT);
    normals.push(0, 0, 1, 0, 0, 1, 0, 0, 1);
    uvs.push(
      0.5,
      0.5,
      0.5 + (v1.x / radius) * uvScale,
      0.5 + (v1.y / (radius * cos18)) * uvScale,
      0.5 + (v2.x / radius) * uvScale,
      0.5 + (v2.y / (radius * cos18)) * uvScale
    );
    faceVertexCount += 3;
  }

  // Back face (-Z, mirrored U so text reads forward from both sides)
  for (let k = 0; k < sides; k++) {
    const v1 = verts[k];
    const v2 = verts[(k + 1) % sides];
    positions.push(0, 0, -halfT, v2.x, v2.y, -halfT, v1.x, v1.y, -halfT);
    normals.push(0, 0, -1, 0, 0, -1, 0, 0, -1);
    uvs.push(
      0.5,
      0.5,
      0.5 - (v2.x / radius) * uvScale,
      0.5 + (v2.y / (radius * cos18)) * uvScale,
      0.5 - (v1.x / radius) * uvScale,
      0.5 + (v1.y / (radius * cos18)) * uvScale
    );
    faceVertexCount += 3;
  }

  // 10-sided metallic brass rim
  let rimVertexCount = 0;
  for (let k = 0; k < sides; k++) {
    const v1 = verts[k];
    const v2 = verts[(k + 1) % sides];
    const dx = v2.x - v1.x;
    const dy = v2.y - v1.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = dy / len;
    const ny = -dx / len;

    positions.push(
      v1.x,
      v1.y,
      halfT,
      v1.x,
      v1.y,
      -halfT,
      v2.x,
      v2.y,
      -halfT,

      v1.x,
      v1.y,
      halfT,
      v2.x,
      v2.y,
      -halfT,
      v2.x,
      v2.y,
      halfT
    );
    for (let j = 0; j < 6; j++) {
      normals.push(nx, ny, 0);
    }
    const u0 = k / sides;
    const u1 = (k + 1) / sides;
    uvs.push(u0, 1, u0, 0, u1, 0, u0, 1, u1, 0, u1, 1);
    rimVertexCount += 6;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.addGroup(0, faceVertexCount, 0);
  geo.addGroup(faceVertexCount, rimVertexCount, 1);
  geo.computeBoundingSphere();
  return geo;
}

function buildCoinNormalTexture(img: HTMLImageElement): THREE.DataTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0, size, size);
  const src = ctx.getImageData(0, 0, size, size).data;
  const out = new Uint8Array(size * size * 4);

  const lum = (x: number, y: number) => {
    const cx = Math.max(0, Math.min(size - 1, x));
    const cy = Math.max(0, Math.min(size - 1, y));
    const i = (cy * size + cx) * 4;
    if (src[i + 3] < 20) return 0.5;
    return (0.299 * src[i] + 0.587 * src[i + 1] + 0.114 * src[i + 2]) / 255;
  };

  const strength = 2.6;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (lum(x + 1, y) - lum(x - 1, y)) * strength;
      const dy = (lum(x, y + 1) - lum(x, y - 1)) * strength;
      const nx = -dx;
      const ny = dy;
      const nz = 1.0;
      const inv = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      const idx = (y * size + x) * 4;
      out[idx] = Math.round((nx * inv * 0.5 + 0.5) * 255);
      out[idx + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
      out[idx + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255);
      out[idx + 3] = 255;
    }
  }

  const normalTex = new THREE.DataTexture(out, size, size, THREE.RGBAFormat);
  normalTex.wrapS = THREE.ClampToEdgeWrapping;
  normalTex.wrapT = THREE.ClampToEdgeWrapping;
  normalTex.anisotropy = 4;
  normalTex.needsUpdate = true;
  return normalTex;
}

let cachedCoinImage: HTMLImageElement | null = null;
let coinPreloadPromise: Promise<void> | null = null;

export function preloadCoinAssets(): Promise<void> {
  if (cachedCoinImage) return Promise.resolve();
  if (coinPreloadPromise) return coinPreloadPromise;

  coinPreloadPromise = new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      cachedCoinImage = img;
      resolve();
    };
    img.onerror = () => resolve();
    img.src = '/coin.png';
  });

  return coinPreloadPromise;
}

export class CoinManager {
  public readonly mesh: THREE.InstancedMesh;
  private coins: CoinItem[] = [];
  private spin = 0;
  private coinTexture: THREE.Texture;
  private engravingNormalMap: THREE.DataTexture | null = null;
  private materials: THREE.Material[];

  constructor() {
    const geo = createDecagonCoinGeometry(0.44, 0.1);

    const faceMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      metalness: 0.72,
      roughness: 0.26,
      emissive: 0x5c4108,
      emissiveIntensity: 0.22,
      envMapIntensity: 1.4,
    });

    const rimMat = new THREE.MeshStandardMaterial({
      color: 0xc99a2e,
      metalness: 0.9,
      roughness: 0.22,
      emissive: 0x5c4108,
      emissiveIntensity: 0.2,
      envMapIntensity: 1.4,
    });

    if (cachedCoinImage && cachedCoinImage.width > 0 && cachedCoinImage.height > 0) {
      this.coinTexture = new THREE.Texture(cachedCoinImage);
      this.coinTexture.needsUpdate = true;
      this.engravingNormalMap = buildCoinNormalTexture(cachedCoinImage);
      faceMat.normalMap = this.engravingNormalMap;
      faceMat.normalScale.set(1.15, 1.15);
    } else {
      this.coinTexture = new THREE.TextureLoader().load('/coin.png', (tex) => {
        const img = tex.image as HTMLImageElement | undefined;
        if (img && img.width > 0 && img.height > 0) {
          cachedCoinImage = img;
          this.engravingNormalMap = buildCoinNormalTexture(img);
          faceMat.normalMap = this.engravingNormalMap;
          faceMat.normalScale.set(1.15, 1.15);
          faceMat.needsUpdate = true;
        }
      });
    }
    this.coinTexture.colorSpace = THREE.SRGBColorSpace;
    this.coinTexture.wrapS = THREE.ClampToEdgeWrapping;
    this.coinTexture.wrapT = THREE.ClampToEdgeWrapping;
    this.coinTexture.anisotropy = 8;
    faceMat.map = this.coinTexture;

    this.materials = [faceMat, rimMat];

    this.mesh = new THREE.InstancedMesh(geo, this.materials, MAX_COINS);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;

    for (let i = 0; i < MAX_COINS; i++) {
      this.coins.push({ active: false, parked: false, x: 0, yOffset: 0, z: 999 });
    }
    this.syncMatrices();
  }

  public reset() {
    for (const c of this.coins) {
      c.active = false;
    }
    this.syncMatrices();
  }

  private spawnOne(x: number, yOffset: number, z: number) {
    for (const c of this.coins) {
      if (!c.active) {
        c.active = true;
        c.parked = false;
        c.x = x;
        c.yOffset = yOffset;
        c.z = z;
        return;
      }
    }
  }

  public spawnTrailForRow(rowZ: number, occupiedLanes: Map<number, ObstacleKind>) {
    if (occupiedLanes.get(1) === 'rondpoint') {
      for (let i = -3; i <= 3; i++) {
        const dz = i * 2.15;
        const curve = Math.cos((i / 3) * (Math.PI / 2));
        const offset = curve * 0.65;
        this.spawnOne(LANE_POSITIONS[0] - offset, 0.9, rowZ + dz);
        this.spawnOne(LANE_POSITIONS[2] + offset, 0.9, rowZ + dz);
      }
      // On Salamandre Boat Rond-Point (w ≈ 1542), lay an inviting coin arc guiding around the 90° virage
      if (Math.abs(((-rowZ % TOTAL_CYCLE_METERS) + TOTAL_CYCLE_METERS) % TOTAL_CYCLE_METERS - 1542) < 12) {
        for (let i = 0; i < 8; i++) {
          this.spawnOne(LANE_POSITIONS[1], 0.9, rowZ - 12 - i * 3.4);
        }
      }
      return;
    }

    // Pick an open lane or a jump-arc / tram-roof lane for inviting Mosta coins
    const openLanes = [0, 1, 2].filter((l) => !occupiedLanes.has(l));
    if (openLanes.length > 0 && Math.random() < 0.85) {
      const lane = openLanes[Math.floor(Math.random() * openLanes.length)];
      const x = LANE_POSITIONS[lane];
      for (let i = 0; i < 6; i++) {
        this.spawnOne(x, 0.9, rowZ + 8 - i * 2.7);
      }
    }

    // Jump arc coins over low barriers
    for (const [lane, kind] of occupiedLanes.entries()) {
      if (kind === 'low_barrier' && Math.random() < 0.7) {
        const x = LANE_POSITIONS[lane];
        for (let i = -2; i <= 2; i++) {
          const arcY = 1.05 + (1 - (i * i) / 6) * 1.45;
          this.spawnOne(x, arcY, rowZ + i * 1.8);
        }
        break;
      }
      if (kind === 'tram_ramp') {
        const x = LANE_POSITIONS[lane];
        for (let i = 0; i < 6; i++) {
          this.spawnOne(x, 3.45, rowZ + 4 - i * 2.6);
        }
      }
    }
  }

  public update(
    dt: number,
    playerX: number,
    playerY: number,
    playerZ: number,
    hasMagnet: boolean,
    onCollect: () => void
  ) {
    this.spin += dt * 3.8;
    const playerWorldY = terrainHeightAt(playerZ) + playerY + 0.95;
    const magnetRangeSq = hasMagnet ? 9.5 * 9.5 : 0;

    for (let i = 0; i < MAX_COINS; i++) {
      const c = this.coins[i];
      if (!c.active) continue;

      if (c.z > playerZ + 14) {
        c.active = false;
        continue;
      }

      const worldY = terrainHeightAt(c.z) + c.yOffset;
      let dx = playerX - c.x;
      let dy = playerWorldY - worldY;
      let dz = playerZ - c.z;
      let distSq = dx * dx + dy * dy + dz * dz;

      // Magnet smoothly pulls nearby coins into the runner
      if (hasMagnet && distSq < magnetRangeSq) {
        const pull = Math.min(1, dt * 13);
        c.x += dx * pull;
        c.yOffset += dy * pull;
        c.z += dz * pull;
        dx = playerX - c.x;
        dy = playerWorldY - (terrainHeightAt(c.z) + c.yOffset);
        dz = playerZ - c.z;
        distSq = dx * dx + dy * dy + dz * dz;
      }

      // Pickup radius
      if (distSq < 1.28 * 1.28) {
        c.active = false;
        onCollect();
      }
    }

    this.syncMatrices();
  }

  private _coinPose: TrackPose = { wx: 0, wy: 0, wz: 0, yaw: 0, macroYaw: 0 };

  private syncMatrices() {
    let dirty = false;
    for (let i = 0; i < MAX_COINS; i++) {
      const c = this.coins[i];
      if (!c.active) {
        if (!c.parked) {
          _dummy.position.set(0, -100, 0);
          _dummy.scale.setScalar(0.001);
          _dummy.updateMatrix();
          this.mesh.setMatrixAt(i, _dummy.matrix);
          c.parked = true;
          dirty = true;
        }
        continue;
      }
      c.parked = false;
      const pose = trackPoseAt(c.z, this._coinPose);
      const wx = pose.wx + c.x * Math.cos(pose.yaw);
      const wz = pose.wz - c.x * Math.sin(pose.yaw);
      const wy = pose.wy + c.yOffset + Math.sin(this.spin + c.z * 0.4) * 0.1;
      _dummy.position.set(wx, wy, wz);
      _dummy.rotation.set(0, pose.yaw + this.spin + c.z * 0.15, 0);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      this.mesh.setMatrixAt(i, _dummy.matrix);
      dirty = true;
    }
    if (dirty) {
      this.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  public dispose() {
    this.mesh.geometry.dispose();
    for (const mat of this.materials) {
      mat.dispose();
    }
    this.coinTexture.dispose();
    this.engravingNormalMap?.dispose();
  }
}
