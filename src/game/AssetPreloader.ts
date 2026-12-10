import * as THREE from 'three';
import { preloadAbdouModel } from '../world/AbdouModel';
import { preloadTramModel } from '../world/TramModel';
import { preloadCoinAssets } from './CoinManager';

let assetsReady = false;
let preloadPromise: Promise<void> | null = null;

export function areGameAssetsReady(): boolean {
  return assetsReady;
}

/**
 * Downloads and prepares all GLB models (Abdou + Mostaganem Blue Tram) and
 * core textures (Mosta Run Club shirt logo + Mosta Coin) before mounting the 3D scene
 * so frame 0 renders the real GLB characters immediately with zero procedural pop-in.
 */
export function preloadAllGameAssets(): Promise<void> {
  if (assetsReady) return Promise.resolve();
  if (preloadPromise) return preloadPromise;

  THREE.Cache.enabled = true;

  preloadPromise = Promise.all([
    preloadAbdouModel(),
    preloadTramModel(),
    preloadCoinAssets(),
  ]).then(() => {
    assetsReady = true;
  });

  return preloadPromise;
}
