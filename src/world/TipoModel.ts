import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const TARGET_CAR_LENGTH = 3.8; // Real-world compact car length (~3.8m)

let cachedTipoPrototype: THREE.Group | null = null;
let loadPromise: Promise<boolean> | null = null;

/**
 * Loads and normalizes `/models/tipo.glb` once so its longest horizontal axis
 * aligns along Z, scaled to real-world car proportions (~3.8m long),
 * centered X/Z, and grounded flush at Y = 0.
 */
export function preloadTipoModel(): Promise<boolean> {
  if (cachedTipoPrototype) return Promise.resolve(true);
  if (loadPromise) return loadPromise;

  loadPromise = new Promise((resolve) => {
    const loader = new GLTFLoader();
    loader.load(
      '/models/tipo.glb',
      (gltf) => {
        const raw = gltf.scene;
        const rawBox = new THREE.Box3().setFromObject(raw);
        const rawSize = rawBox.getSize(new THREE.Vector3());

        const wrapper = new THREE.Group();
        wrapper.add(raw);

        // Align longest horizontal dimension with Z
        if (rawSize.x > rawSize.z) {
          raw.rotation.y = Math.PI / 2;
          wrapper.updateMatrixWorld(true);
        }

        const orientedBox = new THREE.Box3().setFromObject(wrapper);
        const orientedSize = orientedBox.getSize(new THREE.Vector3());
        const lengthScale = TARGET_CAR_LENGTH / Math.max(orientedSize.z, 0.001);
        const maxHeightScale = 1.8 / Math.max(orientedSize.y, 0.001);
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
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const m of mats) {
              if (m && 'envMapIntensity' in m) {
                (m as THREE.MeshStandardMaterial).envMapIntensity = 1.35;
              }
            }
          }
        });

        const normalized = new THREE.Group();
        normalized.add(wrapper);
        cachedTipoPrototype = normalized;
        resolve(true);
      },
      undefined,
      () => resolve(false)
    );
  });

  return loadPromise;
}

/**
 * Returns a parked Fiat Tipo instance grounded at Y=0.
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
    preloadTipoModel().then((ok) => {
      if (ok) attach();
    });
  }

  return root;
}
