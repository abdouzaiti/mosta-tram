import * as THREE from 'three';
import { ZONE_SEQUENCE, ZoneId } from '../game/GameState';
import { buildHistoricScenery } from './HistoricMosta';
import { buildKharoubaScenery } from './Kharouba';
import { buildModernScenery } from './ModernMosta';
import { buildSablettesScenery } from './Sablettes';
import { buildSalamandreScenery } from './Salamandre';

const ZONE_SPAN_METERS = 360;

/**
 * Mostaganem's amphitheater coastal topography:
 * Smooth, gentle hills (flat near z = 0 for menu showcase, rolling ±2.8m across the city).
 */
export function terrainHeightAt(z: number): number {
  const dist = Math.abs(z);
  const ramp = THREE.MathUtils.smoothstep(dist, 15, 70);
  const hill =
    Math.sin(z * 0.022) * 1.9 +
    Math.sin(z * 0.0095 + 1.1) * 1.3;
  return hill * ramp;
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
    case 'kharouba':
      buildKharoubaScenery(container, segIndex);
      break;
  }
}
