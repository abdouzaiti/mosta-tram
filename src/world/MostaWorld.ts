import * as THREE from 'three';
import {
  SEGMENT_LENGTH,
  TOTAL_CYCLE_SEGMENTS,
  ZONE_SEGMENTS,
  ZONE_SEQUENCE,
  ZoneId,
} from '../game/GameState';
import { buildCornicheRoadScenery } from './CornicheRoad';
import { buildHistoricScenery } from './HistoricMosta';
import { buildKharoubaScenery } from './Kharouba';
import { buildMonteeScenery } from './Montee';
import { buildModernScenery } from './ModernMosta';
import { buildSablettesScenery } from './Sablettes';
import { buildSalamandreScenery } from './Salamandre';

export const ZONE_SPAN_METERS = SEGMENT_LENGTH * 6; // 264m standard 6-segment district
export const TOTAL_CYCLE_METERS = SEGMENT_LENGTH * TOTAL_CYCLE_SEGMENTS; // 2112m
export const SEA_LEVEL = -1.65;

const ZONE_RANGES = (() => {
  const ranges: { id: ZoneId; startSeg: number; segs: number; startM: number; spanM: number }[] = [];
  let cursorSeg = 0;
  for (const id of ZONE_SEQUENCE) {
    const segs = ZONE_SEGMENTS[id];
    ranges.push({
      id,
      startSeg: cursorSeg,
      segs,
      startM: cursorSeg * SEGMENT_LENGTH,
      spanM: segs * SEGMENT_LENGTH,
    });
    cursorSeg += segs;
  }
  return ranges;
})();

export function getCornicheLocalSeg(segIndex: number): number {
  const cycleSeg = ((segIndex % TOTAL_CYCLE_SEGMENTS) + TOTAL_CYCLE_SEGMENTS) % TOTAL_CYCLE_SEGMENTS;
  const cornicheRange = ZONE_RANGES.find((r) => r.id === 'corniche')!;
  return cycleSeg - cornicheRange.startSeg;
}

/**
 * Mostaganem's coastal amphitheater + extended curvy Corniche Road + Montée Kharouba viaduct topography:
 * - Flat at start (0m) for clean menu showcase
 * - Non-negative rolling coastal hills across Historic, Modern, Route du Littoral & Salamandre
 * - Gentle level seaside boulevard (+0.45m) along Plage Les Sablettes (w = 506..770m)
 * - Extended 528m rolling small hills & dips ("tal3at w habtat sghar") along Route du Littoral (770..1298m)
 * - Smooth steep viaduct climb ("la montée") up +10.5m to the Kharouba plateau (1576..1792m)
 * - Level +10.5m Kharouba plateau (City on right, Forest + Portaille on left)
 * - Smooth exit ramp returning seamlessly to 0m before the next loop
 */
export function terrainHeightAt(z: number): number {
  if (z >= -16) return 0;
  const d = -z;
  const w = ((d % TOTAL_CYCLE_METERS) + TOTAL_CYCLE_METERS) % TOTAL_CYCLE_METERS;

  const hillEnv =
    THREE.MathUtils.smoothstep(w, 16, 85) *
    (1 - THREE.MathUtils.smoothstep(w, 1518, 1572));

  const hillyWaves =
    Math.sin(w * 0.022) * 1.45 + Math.sin(w * 0.0095 + 1.1) * 1.05 + 2.55;
  const sablettesFlat =
    THREE.MathUtils.smoothstep(w, 452, 504) *
    (1 - THREE.MathUtils.smoothstep(w, 758, 798));
  const cornicheEnv =
    THREE.MathUtils.smoothstep(w, 770, 818) *
    (1 - THREE.MathUtils.smoothstep(w, 1250, 1298));
  const cornicheRipples =
    (Math.sin((w - 770) * 0.056) * 1.15 + Math.sin((w - 770) * 0.029 + 0.8) * 0.72) *
    cornicheEnv;

  const hills =
    (THREE.MathUtils.lerp(hillyWaves, 0.45, sablettesFlat) + cornicheRipples) * hillEnv;

  const climb = THREE.MathUtils.smoothstep(w, 1576, 1792);
  const descend = 1 - THREE.MathUtils.smoothstep(w, 2002, 2090);
  const bridge = climb * descend * 10.5;

  return Math.max(0, hills + bridge);
}

export function terrainSlopeAt(z: number): number {
  const eps = 0.5;
  return (terrainHeightAt(z - eps) - terrainHeightAt(z + eps)) / (2 * eps);
}

/**
 * Horizontal road centerline X offset along Z:
 * - Straight (0m) everywhere except extended Route du Littoral (w = 770..1298m)
 * - Smooth C1-continuous coastal S-curves ("les virages") along the 528m cliffside corniche
 */
export function roadCenterXAt(z: number): number {
  if (z >= -16) return 0;
  const d = -z;
  const w = ((d % TOTAL_CYCLE_METERS) + TOTAL_CYCLE_METERS) % TOTAL_CYCLE_METERS;
  if (w < 770 || w > 1298) return 0;

  const t = (w - 770) / 528;
  const env =
    THREE.MathUtils.smoothstep(t, 0, 0.08) *
    (1 - THREE.MathUtils.smoothstep(t, 0.88, 0.96));
  return (6.2 + 5.4 * Math.sin(t * Math.PI * 5.2 - Math.PI * 0.5)) * env;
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

  let idx = 0;
  for (let i = 0; i < ZONE_RANGES.length; i++) {
    const r = ZONE_RANGES[i];
    if (wrapped >= r.startM && wrapped < r.startM + r.spanM) {
      idx = i;
      break;
    }
  }

  const current = ZONE_RANGES[idx];
  const nextIdx = (idx + 1) % ZONE_RANGES.length;
  const localProgress = (wrapped - current.startM) / current.spanM;
  const blend = THREE.MathUtils.smoothstep(localProgress, 0.84, 1.0);
  return {
    zone: current.id,
    nextZone: ZONE_RANGES[nextIdx].id,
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
