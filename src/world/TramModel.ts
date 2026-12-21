import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export interface TramMetrics {
  length: number;
  width: number;
  roofHeight: number;
}

const TARGET_TRAM_WIDTH = 2.16;

let cachedTramPrototype: THREE.Group | null = null;
let cachedTramMetrics: TramMetrics = {
  length: 18.9,
  width: TARGET_TRAM_WIDTH,
  roofHeight: 2.82,
};
let loadPromise: Promise<boolean> | null = null;
const readyListeners = new Set<() => void>();

export function onTramModelReady(cb: () => void): () => void {
  if (cachedTramPrototype) {
    cb();
    return () => {};
  }
  readyListeners.add(cb);
  return () => readyListeners.delete(cb);
}

export function isTramReady(): boolean {
  return cachedTramPrototype !== null;
}

export function getTramMetrics(): TramMetrics {
  return cachedTramMetrics;
}

/**
 * Loads and normalizes `/models/tram.glb` once, orienting its longest axis along Z,
 * scaling width to 2.16m (fitting inside the 2.65m track lane), centering X/Z, and grounding Y=0.
 */
export function preloadTramModel(): Promise<boolean> {
  if (cachedTramPrototype) return Promise.resolve(true);
  if (loadPromise) return loadPromise;

  loadPromise = new Promise((resolve) => {
    const loader = new GLTFLoader();
    loader.load(
      '/models/opt/tram.glb',
      (gltf) => {
        const raw = gltf.scene;

        // Measure raw bounds before orientation
        const rawBox = new THREE.Box3().setFromObject(raw);
        const rawSize = rawBox.getSize(new THREE.Vector3());

        const wrapper = new THREE.Group();
        wrapper.add(raw);

        // Rotate so the longest horizontal axis aligns with Z (track direction)
        if (rawSize.x > rawSize.z) {
          raw.rotation.y = Math.PI / 2;
          wrapper.updateMatrixWorld(true);
        }

        // Measure oriented bounds and scale uniformly to match track lane width
        const orientedBox = new THREE.Box3().setFromObject(wrapper);
        const orientedSize = orientedBox.getSize(new THREE.Vector3());
        const scale = TARGET_TRAM_WIDTH / Math.max(orientedSize.x, 0.001);
        wrapper.scale.setScalar(scale);
        wrapper.updateMatrixWorld(true);

        // Center X/Z around 0 and place bottom flush on Y = 0
        const finalBox = new THREE.Box3().setFromObject(wrapper);
        const center = finalBox.getCenter(new THREE.Vector3());
        wrapper.position.x -= center.x;
        wrapper.position.z -= center.z;
        wrapper.position.y -= finalBox.min.y;
        wrapper.updateMatrixWorld(true);

        // Recompute exact normalized metrics
        const normBox = new THREE.Box3().setFromObject(wrapper);
        const normSize = normBox.getSize(new THREE.Vector3());

        wrapper.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const m of mats) {
              if (m && 'envMapIntensity' in m) {
                (m as THREE.MeshStandardMaterial).envMapIntensity = 1.1;
              }
            }
          }
        });

        const normalizedRoot = new THREE.Group();
        normalizedRoot.add(wrapper);

        cachedTramPrototype = normalizedRoot;
        cachedTramMetrics = {
          width: normSize.x,
          roofHeight: normSize.y,
          length: normSize.z,
        };

        readyListeners.forEach((cb) => cb());
        readyListeners.clear();
        resolve(true);
      },
      undefined,
      () => {
        // Fallback to procedural tram if GLB fails to load
        resolve(false);
      }
    );
  });

  return loadPromise;
}

const sharedRampMat = new THREE.MeshStandardMaterial({
  color: 0xf59e0b,
  roughness: 0.5,
  metalness: 0.2,
});
let cachedRampGeo: THREE.BoxGeometry | null = null;
let cachedRampKey = '';

function createRampMesh(width: number, length: number, roofHeight: number): THREE.Mesh {
  const rampLen = 5.2;
  const angle = Math.atan2(roofHeight - 0.15, rampLen * 0.85);
  const key = `${width.toFixed(2)}`;
  if (!cachedRampGeo || cachedRampKey !== key) {
    cachedRampGeo?.dispose();
    cachedRampGeo = new THREE.BoxGeometry(width * 0.86, 0.24, rampLen);
    cachedRampKey = key;
  }
  const ramp = new THREE.Mesh(cachedRampGeo, sharedRampMat);
  ramp.position.set(0, roofHeight * 0.48, length / 2 + 2.2);
  ramp.rotation.x = angle;
  ramp.castShadow = true;
  ramp.receiveShadow = true;
  return ramp;
}

const fbBlueMat = new THREE.MeshStandardMaterial({ color: 0x1295e8, roughness: 0.35 });
const fbWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 });
const fbDarkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.4 });
const fbLowerGeo = new THREE.BoxGeometry(2.16, 1.0, 18.6);
const fbMidGeo = new THREE.BoxGeometry(2.12, 1.35, 18.4);
const fbTopGeo = new THREE.BoxGeometry(2.16, 0.4, 18.6);

/**
 * Procedural fallback tram while `/models/tram.glb` streams in.
 */
function createProceduralFallbackTram(): THREE.Group {
  const g = new THREE.Group();
  const lower = new THREE.Mesh(fbLowerGeo, fbBlueMat);
  lower.position.y = 0.6;
  const mid = new THREE.Mesh(fbMidGeo, fbDarkMat);
  mid.position.y = 1.78;
  const top = new THREE.Mesh(fbTopGeo, fbWhiteMat);
  top.position.y = 2.65;
  g.add(lower, mid, top);
  return g;
}

/**
 * Builds a tram Group backed by `/models/tram.glb` (with instant automatic swap
 * if called before async GLB load completes), plus an optional walkable roof ramp.
 */
export function createBlueTram(options?: {
  carriages?: number;
  withRamp?: boolean;
}): {
  group: THREE.Group;
  length: number;
  width: number;
  roofHeight: number;
} {
  const group = new THREE.Group();
  const bodySlot = new THREE.Group();
  group.add(bodySlot);

  const attachGlb = () => {
    while (bodySlot.children.length > 0) {
      bodySlot.remove(bodySlot.children[0]);
    }
    if (cachedTramPrototype) {
      bodySlot.add(cachedTramPrototype.clone(true));
    }
    if (options?.withRamp) {
      bodySlot.add(
        createRampMesh(
          cachedTramMetrics.width,
          cachedTramMetrics.length,
          cachedTramMetrics.roofHeight
        )
      );
    }
  };

  if (cachedTramPrototype) {
    attachGlb();
  } else {
    bodySlot.add(createProceduralFallbackTram());
    if (options?.withRamp) {
      bodySlot.add(
        createRampMesh(
          cachedTramMetrics.width,
          cachedTramMetrics.length,
          cachedTramMetrics.roofHeight
        )
      );
    }
    preloadTramModel().then((ok) => {
      if (ok) attachGlb();
    });
  }

  return {
    group,
    length: cachedTramMetrics.length,
    width: cachedTramMetrics.width,
    roofHeight: cachedTramMetrics.roofHeight,
  };
}
