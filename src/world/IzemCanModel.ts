import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export type IzemCanType = 'magnet' | 'boost' | 'shield' | 'multiplier';

export interface IzemMeta {
  name: string;
  arabicName: string;
  glbPath: string;
  auraColor: number;
  emissiveColor: number;
  badgeBg: string;
}

export const IZEM_CONFIG: Record<IzemCanType, IzemMeta> = {
  magnet: {
    name: 'Izem Hamra',
    arabicName: 'إيزم حمراء',
    glbPath: '/models/izemrouge.glb',
    auraColor: 0xef4444,
    emissiveColor: 0xdc2626,
    badgeBg: 'bg-red-500',
  },
  boost: {
    name: 'Izem Bayda',
    arabicName: 'إيزم بيضاء',
    glbPath: '/models/izemblanche.glb',
    auraColor: 0x38bdf8,
    emissiveColor: 0x0284c7,
    badgeBg: 'bg-sky-400',
  },
  shield: {
    name: 'Izem Mojito',
    arabicName: 'إيزم موخيتو',
    glbPath: '/models/izemmojito.glb',
    auraColor: 0x10b981,
    emissiveColor: 0x059669,
    badgeBg: 'bg-emerald-400',
  },
  multiplier: {
    name: 'Izem Kahla',
    arabicName: 'إيزم كحلة',
    glbPath: '/models/izemnoir.glb',
    auraColor: 0xf59e0b,
    emissiveColor: 0xd97706,
    badgeBg: 'bg-amber-400',
  },
};

const isMobileDevice =
  typeof navigator !== 'undefined' &&
  (/iPhone|iPad|iPod|Android|Mobile/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

const cachedPrototypes: Partial<Record<IzemCanType, THREE.Group>> = {};
let preloadPromise: Promise<boolean> | null = null;
const typeListeners: Record<IzemCanType, Set<() => void>> = {
  magnet: new Set(),
  boost: new Set(),
  shield: new Set(),
  multiplier: new Set(),
};

export function onIzemTypeReady(type: IzemCanType, callback: () => void): () => void {
  if (cachedPrototypes[type]) {
    callback();
    return () => {};
  }
  typeListeners[type].add(callback);
  return () => {
    typeListeners[type].delete(callback);
  };
}

export function isIzemReady(type?: IzemCanType): boolean {
  if (type) return !!cachedPrototypes[type];
  return (
    !!cachedPrototypes.magnet &&
    !!cachedPrototypes.boost &&
    !!cachedPrototypes.shield &&
    !!cachedPrototypes.multiplier
  );
}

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
    // Keep original texture if resize fails
  }
}

/**
 * Normalizes an Izem energy drink can model:
 * Centers the geometry around Y = 0, sets crisp collectible scale (~1.3m height),
 * and optimizes embedded textures for smooth WebGL playback.
 */
function normalizeIzemCan(rawScene: THREE.Group, type: IzemCanType): THREE.Group {
  const wrapper = new THREE.Group();
  wrapper.name = `izem_${type}_wrapper`;

  const box = new THREE.Box3().setFromObject(rawScene);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());

  rawScene.position.x -= center.x;
  rawScene.position.y -= center.y;
  rawScene.position.z -= center.z;

  wrapper.add(rawScene);

  // Prominent collectible scale (~1.3m tall)
  const targetHeight = 1.3;
  const currentHeight = Math.max(size.y, 0.1);
  const scale = targetHeight / currentHeight;
  wrapper.scale.setScalar(scale);

  const maxTexSize = isMobileDevice ? 512 : 1024;
  wrapper.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = false;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (m && 'roughness' in m) {
          const std = m as THREE.MeshStandardMaterial;
          std.roughness = 0.28;
          std.metalness = 0.25;
          std.envMapIntensity = 1.4;
          optimizeTextureForDevice(std.map, maxTexSize);
        }
      }
    }
  });

  return wrapper;
}

/**
 * Procedural fallback can shown briefly while GLB downloads
 */
function createFallbackCan(type: IzemCanType): THREE.Group {
  const g = new THREE.Group();
  const cfg = IZEM_CONFIG[type];

  const bodyColor =
    type === 'magnet'
      ? 0xdc2626
      : type === 'boost'
      ? 0xf8fafc
      : type === 'shield'
      ? 0x10b981
      : 0x18181b;

  const bodyGeo = new THREE.CylinderGeometry(0.24, 0.24, 1.15, 24);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: bodyColor,
    metalness: 0.55,
    roughness: 0.25,
    emissive: cfg.auraColor,
    emissiveIntensity: 0.25,
  });
  const body = new THREE.Mesh(bodyGeo, bodyMat);

  const rimGeo = new THREE.CylinderGeometry(0.21, 0.245, 0.08, 24);
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.9,
    roughness: 0.15,
  });
  const topRim = new THREE.Mesh(rimGeo, rimMat);
  topRim.position.y = 0.58;

  const botRim = new THREE.Mesh(rimGeo, rimMat);
  botRim.position.y = -0.58;

  g.add(body, topRim, botRim);
  return g;
}

/**
 * Preloads all 4 Izem cans in parallel, notifying listeners immediately as each individual can completes:
 * - izemrouge.glb (Izem Hamra -> Magnet)
 * - izemblanche.glb (Izem Bayda -> Boost)
 * - izemmojito.glb (Izem Mojito -> Shield)
 * - izemnoir.glb (Izem Kahla -> Multiplier)
 */
export function preloadIzemModels(): Promise<boolean> {
  if (isIzemReady()) return Promise.resolve(true);
  if (preloadPromise) return preloadPromise;

  THREE.Cache.enabled = true;
  const loader = new GLTFLoader();

  const loadOne = (type: IzemCanType): Promise<boolean> => {
    return new Promise((resolve) => {
      const cfg = IZEM_CONFIG[type];
      loader.load(
        cfg.glbPath,
        (gltf) => {
          const normalized = normalizeIzemCan(gltf.scene, type);
          cachedPrototypes[type] = normalized;
          typeListeners[type].forEach((fn) => {
            try {
              fn();
            } catch {
              // ignore
            }
          });
          typeListeners[type].clear();
          resolve(true);
        },
        undefined,
        () => resolve(false)
      );
    });
  };

  preloadPromise = Promise.all([
    loadOne('magnet'),
    loadOne('boost'),
    loadOne('shield'),
    loadOne('multiplier'),
  ]).then((results) => results.some(Boolean));

  return preloadPromise;
}

/**
 * Creates an Izem Energy Can pickup mesh with subtle surrounding halo underneath
 */
export function createIzemCanMesh(type: IzemCanType): THREE.Group {
  const root = new THREE.Group();
  root.name = `izem_pickup_${type}`;
  const cfg = IZEM_CONFIG[type];

  // Subtle glowing halo ring beneath the can so the can label stays 100% unobstructed
  const haloGeo = new THREE.TorusGeometry(0.54, 0.032, 8, 24);
  const haloMat = new THREE.MeshStandardMaterial({
    color: cfg.auraColor,
    emissive: cfg.auraColor,
    emissiveIntensity: 0.95,
    roughness: 0.1,
    metalness: 0.5,
  });
  const halo = new THREE.Mesh(haloGeo, haloMat);
  halo.rotation.x = Math.PI / 2;
  halo.position.y = -0.68;
  root.add(halo);

  // Model container
  const modelContainer = new THREE.Group();
  root.add(modelContainer);

  const applyModel = () => {
    while (modelContainer.children.length > 0) {
      modelContainer.remove(modelContainer.children[0]);
    }
    const proto = cachedPrototypes[type];
    if (proto) {
      const clone = proto.clone(true);
      modelContainer.add(clone);
    } else {
      modelContainer.add(createFallbackCan(type));
    }
  };

  applyModel();

  if (!cachedPrototypes[type]) {
    onIzemTypeReady(type, applyModel);
    preloadIzemModels();
  }

  return root;
}
