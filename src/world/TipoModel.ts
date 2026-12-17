import * as THREE from 'three';
import { USDZLoader } from 'three/addons/loaders/USDZLoader.js';
import { textureLibrary } from './ProceduralTextures';

const TARGET_CAR_LENGTH = 4.25; // Real-world Fiat Tipo sedan length (~4.25m)

const isMobileDevice =
  typeof navigator !== 'undefined' &&
  (/iPhone|iPad|iPod|Android|Mobile/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

let cachedTipoPrototype: THREE.Group | null = null;
let loadPromise: Promise<boolean> | null = null;
const readyListeners: Set<() => void> = new Set();

let sharedCarShadowGeo: THREE.PlaneGeometry | null = null;
let sharedCarShadowMat: THREE.MeshBasicMaterial | null = null;

function createCarContactShadow(): THREE.Mesh {
  if (!sharedCarShadowGeo) {
    sharedCarShadowGeo = new THREE.PlaneGeometry(2.35, 4.75);
    sharedCarShadowGeo.rotateX(-Math.PI / 2);
  }
  if (!sharedCarShadowMat) {
    sharedCarShadowMat = new THREE.MeshBasicMaterial({
      map: textureLibrary.getContactShadowTexture(),
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
  }
  const m = new THREE.Mesh(sharedCarShadowGeo, sharedCarShadowMat);
  m.position.y = 0.025;
  m.renderOrder = 3;
  return m;
}

export function onTipoModelReady(callback: () => void): () => void {
  if (cachedTipoPrototype) {
    callback();
    return () => {};
  }
  readyListeners.add(callback);
  return () => {
    readyListeners.delete(callback);
  };
}

export function isTipoReady(): boolean {
  return !!cachedTipoPrototype;
}

/**
 * Downscales huge embedded 4K GLB textures to keep GPU memory fast and safe on all devices.
 */
function optimizeTextureForDevice(tex: THREE.Texture | null | undefined, maxDim: number) {
  if (!tex || !tex.image) return;
  const img = tex.image as { width?: number; height?: number };
  const w = img.width || 0;
  const h = img.height || 0;
  if (w <= maxDim && h <= maxDim) return;

  try {
    const scale = maxDim / Math.max(w, h);
    const nw = Math.max(64, Math.round(w * scale));
    const nh = Math.max(64, Math.round(h * scale));
    const canvas = document.createElement('canvas');
    canvas.width = nw;
    canvas.height = nh;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(tex.image as CanvasImageSource, 0, 0, nw, nh);
      if (typeof ImageBitmap !== 'undefined' && tex.image instanceof ImageBitmap) {
        tex.image.close();
      }
      tex.image = canvas;
      tex.needsUpdate = true;
    }
  } catch {
    // Keep original texture if canvas resize fails
  }
}

/**
 * Fallback procedural Fiat Tipo sedan facing -Z (matching tipo.glb local orientation)
 * while `/models/tipo.glb` finishes downloading.
 */
function createFallbackTipo(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0x64748b,
    roughness: 0.25,
    metalness: 0.35,
    clearcoat: 0.9,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.1,
    metalness: 0.6,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfef3c7,
    emissiveIntensity: 2.0,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xef4444,
    emissiveIntensity: 1.5,
  });

  const lower = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.62, 4.2), bodyMat);
  lower.position.set(0, 0.54, 0);
  lower.castShadow = true;
  lower.receiveShadow = true;

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.58, 2.25), bodyMat);
  cabin.position.set(0, 1.12, 0.15);
  cabin.castShadow = true;

  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.44, 2.1), glassMat);
  glass.position.set(0, 1.1, 0.15);

  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.24, 0.1), darkMat);
  grille.position.set(0, 0.56, -2.08);

  [-0.66, 0.66].forEach((lx) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.08), headlightMat);
    hl.position.set(lx, 0.62, -2.09);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.08), taillightMat);
    tl.position.set(lx, 0.68, 2.09);
    g.add(hl, tl);
  });

  const wheelGeo = new THREE.CylinderGeometry(0.33, 0.33, 0.24, 14);
  [
    [-0.9, -1.3],
    [0.9, -1.3],
    [-0.9, 1.3],
    [0.9, 1.3],
  ].forEach(([wx, wz]) => {
    const w = new THREE.Mesh(wheelGeo, darkMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.33, wz);
    g.add(w);
  });

  g.add(lower, cabin, glass, grille, createCarContactShadow());
  g.rotation.y = Math.PI; // Face player (+Z)
  return g;
}

/**
 * Loads and normalizes `/models/tipo.usdz` once so its longest horizontal axis
 * aligns along Z (front pointing -Z), scaled to real-world Fiat Tipo proportions (~4.25m long),
 * centered X/Z, and grounded flush at Y = 0.
 */
export function preloadTipoModel(): Promise<boolean> {
  if (cachedTipoPrototype) return Promise.resolve(true);
  if (loadPromise) return loadPromise;

  loadPromise = new Promise((resolve) => {
    const loader = new USDZLoader();
    loader.load(
      '/models/tipo.usdz',
      (usdzGroup) => {
        const raw = usdzGroup;
        const rawBox = new THREE.Box3().setFromObject(raw);
        const rawSize = rawBox.getSize(new THREE.Vector3());

        const wrapper = new THREE.Group();
        wrapper.add(raw);

        // Align longest horizontal dimension with Z and face player (+Z)
        if (rawSize.x > rawSize.z) {
          raw.rotation.y = Math.PI / 2 + Math.PI;
        } else {
          raw.rotation.y = Math.PI;
        }
        wrapper.updateMatrixWorld(true);

        const orientedBox = new THREE.Box3().setFromObject(wrapper);
        const orientedSize = orientedBox.getSize(new THREE.Vector3());
        const lengthScale = TARGET_CAR_LENGTH / Math.max(orientedSize.z, 0.001);
        const maxHeightScale = 1.9 / Math.max(orientedSize.y, 0.001);
        const scale = Math.min(lengthScale, maxHeightScale);

        wrapper.scale.setScalar(scale);
        wrapper.updateMatrixWorld(true);

        const finalBox = new THREE.Box3().setFromObject(wrapper);
        const center = finalBox.getCenter(new THREE.Vector3());
        wrapper.position.x -= center.x;
        wrapper.position.z -= center.z;
        wrapper.position.y -= finalBox.min.y;
        wrapper.updateMatrixWorld(true);

        const maxTexSize = isMobileDevice ? 512 : 1024;
        wrapper.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const m of mats) {
              if (m && 'envMapIntensity' in m) {
                const std = m as THREE.MeshStandardMaterial;
                std.envMapIntensity = 1.5;
                if (std.color && std.color.r > 0.7 && std.color.g > 0.7 && std.color.b > 0.7) {
                  std.color.setHex(0x64748b);
                }
                optimizeTextureForDevice(std.map, maxTexSize);
              }
            }
          }
        });

        const normalized = new THREE.Group();
        normalized.add(wrapper, createCarContactShadow());
        cachedTipoPrototype = normalized;

        readyListeners.forEach((fn) => {
          try {
            fn();
          } catch {
            // ignore
          }
        });
        readyListeners.clear();
        resolve(true);
      },
      undefined,
      () => resolve(false)
    );
  });

  return loadPromise;
}

/**
 * Returns a Fiat Tipo instance grounded at Y=0.
 * Shows a clean fallback sedan immediately while `tipo.glb` downloads and swaps
 * automatically once loaded.
 */
export function createParkedTipo(): THREE.Group {
  const root = new THREE.Group();
  const attach = () => {
    if (!cachedTipoPrototype) return;
    while (root.children.length > 0) root.remove(root.children[0]);
    const car = cachedTipoPrototype.clone(true);
    root.add(car);
  };

  if (cachedTipoPrototype) {
    attach();
  } else {
    root.add(createFallbackTipo());
    onTipoModelReady(attach);
    preloadTipoModel();
  }

  return root;
}
