import * as THREE from 'three';
import { preloadAbdouModel } from '../world/AbdouModel';
import { preloadEverestAssets } from '../world/EverestAcademyLandmark';
import { preloadMotoModel } from '../world/MotoModel';
import { preloadTramModel } from '../world/TramModel';
import { preloadCoinAssets } from './CoinManager';

let assetsReady = false;
let preloadPromise: Promise<void> | null = null;

export function areGameAssetsReady(): boolean {
  return assetsReady;
}

/**
 * Downloads and prepares all GLB models (Abdou + Blue Tram + Moto) and
 * core textures (Mosta Run Club shirt logo + Mosta Coin + Everest Academy logo)
 * before mounting the 3D scene.
 * Includes a 3000ms safety timeout so mobile connections (4G/5G on iPhone)
 * never hang on the loading screen; models fall back seamlessly to procedural variants
 * and swap in as soon as they finish downloading.
 */
export function preloadAllGameAssets(): Promise<void> {
  if (assetsReady) return Promise.resolve();
  if (preloadPromise) return preloadPromise;

  THREE.Cache.enabled = true;

  const loadAll = Promise.allSettled([
    preloadAbdouModel(),
    preloadTramModel(),
    preloadMotoModel(),
    preloadCoinAssets(),
    preloadEverestAssets(),
  ]);

  const timeout = new Promise<void>((resolve) => {
    setTimeout(resolve, 3000);
  });

  preloadPromise = Promise.race([loadAll, timeout])
    .then(() => {
      assetsReady = true;
    })
    .catch(() => {
      assetsReady = true;
    });

  return preloadPromise;
}
