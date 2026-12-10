import * as THREE from 'three';
import { ZONE_SEQUENCE, ZoneId } from '../game/GameState';
import { buildCornicheRoadScenery } from './CornicheRoad';
import { buildHistoricScenery } from './HistoricMosta';
import { buildKharoubaScenery } from './Kharouba';
import { buildMonteeScenery } from './Montee';
import { buildModernScenery } from './ModernMosta';
import { buildSablettesScenery } from './Sablettes';
import { buildSalamandreScenery } from './Salamandre';

export const ZONE_SPAN_METERS = 264; // Exact 6 * 44m segments per district
export const TOTAL_CYCLE_METERS = ZONE_SPAN_METERS * ZONE_SEQUENCE.length; // 1848m
export const SEA_LEVEL = -1.65;

/**
 * Mostaganem's coastal amphitheater + curvy Corniche Road + Montée Kharouba viaduct topography:
 * - Flat at start (0m) for clean menu showcase
 * - Non-negative rolling coastal hills across Historic, Modern, Route du Littoral & Salamandre
 * - Gentle level seaside boulevard (+0.45m) along Plage Les Sablettes for a seamless beach shoreline
 * - Rolling small hills & dips ("tal3at w habtat sghar") along Route du Littoral (770..1034m)
 * - Smooth steep viaduct climb ("la montée") up +10.5m to the Kharouba plateau
 * - Level +10.5m Kharouba plateau (City on right, Forest + Portaille on left)
 * - Smooth exit ramp returning seamlessly to 0m before the next loop
 */
export function terrainHeightAt(z: number): number {
  if (z >= -16) return 0;
  const d = -z;
  const w = ((d % TOTAL_CYCLE_METERS) + TOTAL_CYCLE_METERS) % TOTAL_CYCLE_METERS;

  const hillEnv =
    THREE.MathUtils.smoothstep(w, 16, 85) *
    (1 - THREE.MathUtils.smoothstep(w, 1254, 1308));

  const hillyWaves =
    Math.sin(w * 0.022) * 1.45 + Math.sin(w * 0.0095 + 1.1) * 1.05 + 2.55;
  const sablettesFlat =
    THREE.MathUtils.smoothstep(w, 452, 504) *
    (1 - THREE.MathUtils.smoothstep(w, 755, 795));
  const cornicheEnv =
    THREE.MathUtils.smoothstep(w, 770, 815) *
    (1 - THREE.MathUtils.smoothstep(w, 990, 1034));
  const cornicheRipples =
    (Math.sin((w - 770) * 0.058) * 1.05 + Math.sin((w - 770) * 0.031 + 0.8) * 0.65) *
    cornicheEnv;

  const hills =
    (THREE.MathUtils.lerp(hillyWaves, 0.45, sablettesFlat) + cornicheRipples) * hillEnv;

  const climb = THREE.MathUtils.smoothstep(w, 1312, 1528);
  const descend = 1 - THREE.MathUtils.smoothstep(w, 1738, 1826);
  const bridge = climb * descend * 10.5;

  return Math.max(0, hills + bridge);
}

export function terrainSlopeAt(z: number): number {
  const eps = 0.5;
  return (terrainHeightAt(z - eps) - terrainHeightAt(z + eps)) / (2 * eps);
}

/**
 * Horizontal road centerline X offset along Z:
 * - Straight (0m) everywhere except Route du Littoral (w = 770..1034m)
 * - Smooth C1-continuous coastal S-curves ("les virages") along the cliffside corniche
 */
export function roadCenterXAt(z: number): number {
  if (z >= -16) return 0;
  const d = -z;
  const w = ((d % TOTAL_CYCLE_METERS) + TOTAL_CYCLE_METERS) % TOTAL_CYCLE_METERS;
  if (w < 770 || w > 1034) return 0;

  const t = (w - 770) / ZONE_SPAN_METERS;
  const env =
    THREE.MathUtils.smoothstep(t, 0, 0.16) *
    (1 - THREE.MathUtils.smoothstep(t, 0.78, 0.94));
  return (6.2 + 5.4 * Math.sin(t * Math.PI * 3.2 - Math.PI * 0.5)) * env;
}

export function roadCurveSlopeAt(z: number): number {
  const eps = 0.5;
  return (roadCenterXAt(z - eps) - roadCenterXAt(z + eps)) / (2 * eps);
}

/**
 * Computes current Mostaganem zone & smooth blend factor for sky/fog transitions.
 */
export function getZoneAtDistance(distanceMeters: number): {
  zone: ZoneId;
  nextZone: ZoneId;
  blend: number;
} {
  const wrapped =
    ((distanceMeters % TOTAL_CYCLE_METERS) + TOTAL_CYCLE_METERS) % TOTAL_CYCLE_METERS;
  const idx = Math.floor(wrapped / ZONE_SPAN_METERS);
  const nextIdx = (idx + 1) % ZONE_SEQUENCE.length;
  const localProgress = (wrapped % ZONE_SPAN_METERS) / ZONE_SPAN_METERS;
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
    case 'sablettes':
      buildSablettesScenery(container, segIndex);
      break;
    case 'corniche':
      buildCornicheRoadScenery(container, segIndex);
      break;
    case 'salamandre':
      buildSalamandreScenery(container, segIndex);
      break;
    case 'montee':
      buildMonteeScenery(container, segIndex);
      break;
    case 'kharouba':
      buildKharoubaScenery(container, segIndex);
      break;
  }
}
