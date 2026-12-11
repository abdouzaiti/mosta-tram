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

const cachedPrototypes: Partial<Record<IzemCanType, THREE.Group>> = {};
let preloadPromise: Promise<boolean> | null = null;
const readyListeners: Set<() => void> = new Set();

export function onIzemModelReady(callback: () => void): () => void {
  readyListeners.add(callback);
  return () => {
    readyListeners.delete(callback);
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

/**
 * Normalizes an Izem energy drink can model:
 * Centers the geometry around Y = 0 (origin at waist),
 * sets proper collectible scale (~1.1m height),
 * and tunes PBR metallic/roughness for Mediterranean sun reflection.
 */
function normalizeIzemCan(rawScene: THREE.Group, type: IzemCanType): THREE.Group {
  const wrapper = new THREE.Group();
  wrapper.name = `izem_${type}_wrapper`;

  const box = new THREE.Box3().setFromObject(rawScene);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());

  // Center horizontally and vertically
  rawScene.position.x -= center.x;
  rawScene.position.y -= center.y;
  rawScene.position.z -= center.z;

  wrapper.add(rawScene);

  // Scale can to standard collectible height of 1.1m
  const targetHeight = 1.1;
  const currentHeight = Math.max(size.y, 0.1);
  const scale = targetHeight / currentHeight;
  wrapper.scale.setScalar(scale);

  // Enhance materials for Mediterranean sunlight and reflections
  wrapper.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = false;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (m && 'roughness' in m) {
          const std = m as THREE.MeshStandardMaterial;
          std.roughness = 0.32;
          std.metalness = 0.28;
          std.envMapIntensity = 1.35;
        }
      }
    }
  });

  return wrapper;
}

/**
 * Creates a procedural fallback can cylinder with matching colors while GLB is loading
 */
function createFallbackCan(type: IzemCanType): THREE.Group {
  const g = new THREE.Group();
  const cfg = IZEM_CONFIG[type];

  // Aluminum body
  const bodyGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.95, 24);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: type === 'magnet' ? 0xef4444 : type === 'boost' ? 0xf8fafc : type === 'shield' ? 0x10b981 : 0x18181b,
    metalness: 0.6,
    roughness: 0.25,
    emissive: cfg.auraColor,
    emissiveIntensity: 0.3,
  });
  const body = new THREE.Mesh(bodyGeo, bodyMat);

  // Top aluminum rim
  const rimGeo = new THREE.CylinderGeometry(0.18, 0.205, 0.06, 24);
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.9,
    roughness: 0.15,
  });
  const topRim = new THREE.Mesh(rimGeo, rimMat);
  topRim.position.y = 0.48;

  // Bottom aluminum rim
  const botRim = new THREE.Mesh(rimGeo, rimMat);
  botRim.position.y = -0.48;

  g.add(body, topRim, botRim);
  return g;
}

/**
 * Preloads all 4 Izem cans in parallel:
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
          resolve(true);
        },
        undefined,
        () => {
          // If network error, keep fallback
          resolve(false);
        }
      );
    });
  };

  preloadPromise = Promise.all([
    loadOne('magnet'),
    loadOne('boost'),
    loadOne('shield'),
    loadOne('multiplier'),
  ]).then((results) => {
    const allOk = results.some(Boolean);
    if (allOk) {
      readyListeners.forEach((fn) => {
        try {
          fn();
        } catch {
          // ignore
        }
      });
    }
    return allOk;
  });

  return preloadPromise;
}

/**
 * Creates an Izem Energy Can pickup mesh with surrounding energy halo and glow
 */
export function createIzemCanMesh(type: IzemCanType): THREE.Group {
  const root = new THREE.Group();
  root.name = `izem_pickup_${type}`;
  const cfg = IZEM_CONFIG[type];

  // Rotating energy ring around waist
  const haloGeo = new THREE.TorusGeometry(0.55, 0.035, 8, 24);
  const haloMat = new THREE.MeshStandardMaterial({
    color: cfg.auraColor,
    emissive: cfg.auraColor,
    emissiveIntensity: 0.9,
    roughness: 0.1,
    metalness: 0.5,
  });
  const halo = new THREE.Mesh(haloGeo, haloMat);
  halo.rotation.x = Math.PI / 2;
  root.add(halo);

  // Ground beacon disc underneath
  const discGeo = new THREE.RingGeometry(0.1, 0.48, 20);
  const discMat = new THREE.MeshBasicMaterial({
    color: cfg.auraColor,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const disc = new THREE.Mesh(discGeo, discMat);
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = -0.52;
  root.add(disc);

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
    onIzemModelReady(() => {
      applyModel();
    });
  }

  return root;
}
