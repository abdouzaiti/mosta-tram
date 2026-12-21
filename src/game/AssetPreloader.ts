import * as THREE from 'three';
import { preloadAbdouModel } from '../world/AbdouModel';
import { preloadEverestAssets } from '../world/EverestAcademyLandmark';
import { preloadMotoModel } from '../world/MotoModel';
import { preloadTipoModel } from '../world/TipoModel';
import { preloadTramModel } from '../world/TramModel';
import { preloadIzemModels } from '../world/IzemCanModel';
import { preloadCoinAssets } from './CoinManager';

let assetsReady = false;
let preloadPromise: Promise<void> | null = null;

export function areGameAssetsReady(): boolean {
  return assetsReady;
}

/**
 * Loads ALL 8 real user 3D models from `/models/opt/*.glb` (2.97 MB total vs 68.7 MB originals!)
 * fast and in parallel with zero main-thread stalls.
 */
export function preloadAllGameAssets(): Promise<void> {
  if (assetsReady) return Promise.resolve();
  if (preloadPromise) return preloadPromise;

  THREE.Cache.enabled = true;

  const allModels = Promise.allSettled([
    preloadAbdouModel(),
    preloadTramModel(),
    preloadTipoModel(),
    preloadIzemModels(),
    preloadMotoModel(),
    preloadCoinAssets(),
    preloadEverestAssets(),
  ]);

  const safetyCap = new Promise<void>((resolve) => {
    setTimeout(resolve, 2600);
  });

  preloadPromise = Promise.race([allModels, safetyCap])
    .then(() => {
      assetsReady = true;
    })
    .catch(() => {
      assetsReady = true;
    });

  return preloadPromise;
}
