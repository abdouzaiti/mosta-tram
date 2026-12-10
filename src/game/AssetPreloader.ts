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
 * before mounting the 3D scene so frame 0 renders with zero pop-in.
 */
export function preloadAllGameAssets(): Promise<void> {
  if (assetsReady) return Promise.resolve();
  if (preloadPromise) return preloadPromise;

  THREE.Cache.enabled = true;

  preloadPromise = Promise.all([
    preloadAbdouModel(),
    preloadTramModel(),
    preloadMotoModel(),
    preloadCoinAssets(),
    preloadEverestAssets(),
  ]).then(() => {
    assetsReady = true;
  });

  return preloadPromise;
}
