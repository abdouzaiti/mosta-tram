import * as THREE from 'three';
import { ZONE_SEQUENCE, ZoneId } from '../game/GameState';
import { buildHistoricScenery } from './HistoricMosta';
import { buildKharoubaScenery } from './Kharouba';
import { buildMonteeScenery } from './Montee';
import { buildModernScenery } from './ModernMosta';
import { buildSablettesScenery } from './Sablettes';
import { buildSalamandreScenery } from './Salamandre';

const ZONE_SPAN_METERS = 264; // Exact 6 * 44m segments per district
export const SEA_LEVEL = -1.65;

/**
 * Mostaganem's coastal amphitheater + Montée Kharouba viaduct topography:
 * - Flat at start (0m) for clean menu showcase
 * - Non-negative rolling coastal hills across Historic, Modern & Salamandre (always above SEA_LEVEL)
 * - Gentle level seaside boulevard (+0.45m) along Plage Les Sablettes for a seamless beach shoreline
 * - Smooth steep viaduct climb ("la montée") up +10.5m to the Kharouba plateau
 * - Level +10.5m Kharouba plateau (City on right, Forest + Portaille on left)
 * - Smooth exit ramp returning seamlessly to 0m before the next loop
 */
export function terrainHeightAt(z: number): number {
  if (z >= -16) return 0;
  const totalCycle = ZONE_SPAN_METERS * ZONE_SEQUENCE.length; // 1584m
  const d = -z;
  const w = ((d % totalCycle) + totalCycle) % totalCycle;

  const hillEnv =
    THREE.MathUtils.smoothstep(w, 16, 85) *
    (1 - THREE.MathUtils.smoothstep(w, 990, 1044));

  const hillyWaves =
    Math.sin(w * 0.022) * 1.45 + Math.sin(w * 0.0095 + 1.1) * 1.05 + 2.55;
  const sablettesFlat =
    THREE.MathUtils.smoothstep(w, 452, 504) *
    (1 - THREE.MathUtils.smoothstep(w, 775, 835));
  const hills = THREE.MathUtils.lerp(hillyWaves, 0.45, sablettesFlat) * hillEnv;

  const climb = THREE.MathUtils.smoothstep(w, 1048, 1264);
  const descend = 1 - THREE.MathUtils.smoothstep(w, 1474, 1562);
  const bridge = climb * descend * 10.5;

  return hills + bridge;
}

export function terrainSlopeAt(z: number): number {
  const eps = 0.5;
  return (terrainHeightAt(z - eps) - terrainHeightAt(z + eps)) / (2 * eps);
}

/**
 * Computes current Mostaganem zone & smooth blend factor for sky/fog transitions.
 */
export function getZoneAtDistance(distanceMeters: number): {
  zone: ZoneId;
  nextZone: ZoneId;
  blend: number;
} {
  const totalCycle = ZONE_SPAN_METERS * ZONE_SEQUENCE.length;
  const wrapped = ((distanceMeters % totalCycle) + totalCycle) % totalCycle;
  const idx = Math.floor(wrapped / ZONE_SPAN_METERS);
  const nextIdx = (idx + 1) % ZONE_SEQUENCE.length;
  const localProgress = (wrapped % ZONE_SPAN_METERS) / ZONE_SPAN_METERS;
  // Blend over the final 18% of each district
  const blend = THREE.MathUtils.smoothstep(localProgress, 0.82, 1.0);
  return {
    zone: ZONE_SEQUENCE[idx],
    nextZone: ZONE_SEQUENCE[nextIdx],
    blend,
  };
}

export function populateZoneScenery(
  container: THREE.Group,
  zone: ZoneId,
  segIndex: number
) {
  switch (zone) {
    case 'historic':
      buildHistoricScenery(container, segIndex);
      break;
    case 'modern':
      buildModernScenery(container, segIndex);
      break;
    case 'salamandre':
      buildSalamandreScenery(container, segIndex);
      break;
    case 'sablettes':
      buildSablettesScenery(container, segIndex);
      break;
    case 'montee':
      buildMonteeScenery(container, segIndex);
      break;
    case 'kharouba':
      buildKharoubaScenery(container, segIndex);
      break;
  }
}
