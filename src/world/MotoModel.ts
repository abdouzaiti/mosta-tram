import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const TARGET_MOTO_LENGTH = 1.95;

let cachedMotoPrototype: THREE.Group | null = null;
let loadPromise: Promise<boolean> | null = null;
const readyListeners = new Set<() => void>();

/**
 * Loads and normalizes the user's real `/models/moto.glb` once so its longest horizontal axis
 * aligns along Z, scaled to real-world proportions (~1.95m), centered X/Z, grounded at Y = 0.
 * Shadow-map passes are disabled on this dense 202k-vertex prop for high frame rates.
 */
export function preloadMotoModel(): Promise<boolean> {
  if (cachedMotoPrototype) return Promise.resolve(true);
  if (loadPromise) return loadPromise;

  loadPromise = new Promise((resolve) => {
    const loader = new GLTFLoader();
    loader.load(
      '/models/opt/moto.glb',
      (gltf) => {
        const raw = gltf.scene;
        const rawBox = new THREE.Box3().setFromObject(raw);
        const rawSize = rawBox.getSize(new THREE.Vector3());

        const wrapper = new THREE.Group();
        wrapper.add(raw);

        if (rawSize.x > rawSize.z) {
          raw.rotation.y = Math.PI / 2;
          wrapper.updateMatrixWorld(true);
        }

        const orientedBox = new THREE.Box3().setFromObject(wrapper);
        const orientedSize = orientedBox.getSize(new THREE.Vector3());
        const lengthScale = TARGET_MOTO_LENGTH / Math.max(orientedSize.z, 0.001);
        const maxHeightScale = 1.4 / Math.max(orientedSize.y, 0.001);
        const scale = Math.min(lengthScale, maxHeightScale);

        wrapper.scale.setScalar(scale);
        wrapper.updateMatrixWorld(true);

        const finalBox = new THREE.Box3().setFromObject(wrapper);
        const center = finalBox.getCenter(new THREE.Vector3());
        wrapper.position.x -= center.x;
        wrapper.position.z -= center.z;
        wrapper.position.y -= finalBox.min.y;
        wrapper.updateMatrixWorld(true);

        wrapper.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            // Skip shadow-map depth draws on the 202k-vertex parked prop
            mesh.castShadow = false;
            mesh.receiveShadow = false;
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const m of mats) {
              if (m && 'envMapIntensity' in m) {
                (m as THREE.MeshStandardMaterial).envMapIntensity = 1.25;
              }
            }
          }
        });

        const normalized = new THREE.Group();
        normalized.add(wrapper);
        cachedMotoPrototype = normalized;

        readyListeners.forEach((cb) => {
          try {
            cb();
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
 * Returns a real parked motorcycle instance grounded at Y=0 with subtle kickstand tilt.
 */
export function createParkedMoto(): THREE.Group {
  const root = new THREE.Group();
  const attach = () => {
    if (!cachedMotoPrototype) return;
    while (root.children.length > 0) root.remove(root.children[0]);
    const bike = cachedMotoPrototype.clone(true);
    bike.rotation.z = 0.08;
    root.add(bike);
  };

  if (cachedMotoPrototype) {
    attach();
  } else {
    readyListeners.add(attach);
  }

  return root;
}
