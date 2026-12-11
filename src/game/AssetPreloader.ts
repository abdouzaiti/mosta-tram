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
 * Downloads and prepares all GLB models (Abdou + Blue Tram + Moto + Tipo + Izem Energy Cans)
 * and core textures before mounting the 3D scene.
 */
export function preloadAllGameAssets(): Promise<void> {
  if (assetsReady) return Promise.resolve();
  if (preloadPromise) return preloadPromise;

  THREE.Cache.enabled = true;

  const loadAll = Promise.allSettled([
    preloadAbdouModel(),
    preloadTramModel(),
    preloadMotoModel(),
    preloadTipoModel(),
    preloadIzemModels(),
    preloadCoinAssets(),
    preloadEverestAssets(),
  ]);

  const timeout = new Promise<void>((resolve) => {
    setTimeout(resolve, 6000);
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
