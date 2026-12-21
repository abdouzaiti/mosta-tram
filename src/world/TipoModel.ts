import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { textureLibrary } from './ProceduralTextures';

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
 * Loads the user's REAL Fiat Tipo converted from `tipo.usdz` into `/models/opt/tipo.glb`:
 * - 27.74 MB / 1.4M tris / 140 meshes -> 0.39 MB / 20.7k tris / 16 meshes
 * - Pre-normalized to ~4.25m length, grounded flush at Y = 0, mid-grey (#64748b), facing player (+Z).
 * - Zero USDZ main-thread freeze!
 */
export function preloadTipoModel(): Promise<boolean> {
  if (cachedTipoPrototype) return Promise.resolve(true);
  if (loadPromise) return loadPromise;

  loadPromise = new Promise((resolve) => {
    const loader = new GLTFLoader();
    loader.load(
      '/models/opt/tipo.glb',
      (gltf) => {
        const wrapper = gltf.scene;
        wrapper.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            mesh.castShadow = false;
            mesh.receiveShadow = false;
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const m of mats) {
              if (m && 'envMapIntensity' in m) {
                (m as THREE.MeshStandardMaterial).envMapIntensity = 1.45;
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
 * Returns the user's real Fiat Tipo sedan grounded at Y = 0 and facing +Z (toward the player).
 */
export function createParkedTipo(): THREE.Group {
  const root = new THREE.Group();
  const attach = () => {
    if (!cachedTipoPrototype) return;
    while (root.children.length > 0) root.remove(root.children[0]);
    root.add(cachedTipoPrototype.clone(true));
  };

  if (cachedTipoPrototype) {
    attach();
  } else {
    root.add(createCarContactShadow());
    onTipoModelReady(attach);
    preloadTipoModel();
  }

  return root;
}
