import * as THREE from 'three';
import {
  SEGMENT_LENGTH,
  TOTAL_CYCLE_SEGMENTS,
  ZONE_SEGMENTS,
  ZONE_SEQUENCE,
  ZoneId,
} from '../game/GameState';
import { buildArsaScenery } from './Arsa';
import { buildCornicheRoadScenery } from './CornicheRoad';
import { buildHistoricScenery } from './HistoricMosta';
import { buildKharoubaScenery } from './Kharouba';
import { buildMonteeScenery } from './Montee';
import { buildModernScenery } from './ModernMosta';
import { buildSablettesScenery } from './Sablettes';
import { buildSalamandreScenery } from './Salamandre';

export const ZONE_SPAN_METERS = SEGMENT_LENGTH * 6; // 264m standard 6-segment district
export const TOTAL_CYCLE_METERS = SEGMENT_LENGTH * TOTAL_CYCLE_SEGMENTS; // 2288m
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
  return getZoneLocalSeg('corniche', segIndex);
}

export function getZoneLocalSeg(zone: ZoneId, segIndex: number): number {
  const cycleSeg = ((segIndex % TOTAL_CYCLE_SEGMENTS) + TOTAL_CYCLE_SEGMENTS) % TOTAL_CYCLE_SEGMENTS;
  const range = ZONE_RANGES.find((r) => r.id === zone)!;
  return cycleSeg - range.startSeg;
}

/**
 * Mostaganem's coastal amphitheater + extended curvy Corniche Road + 90° Port Virage -> El Arsa -> Montée Kharouba:
 * - Flat at start (0m) for clean menu showcase
 * - Non-negative rolling coastal hills across Historic, Modern, Route du Littoral & Salamandre
 * - Level harbor intersection at end of Salamandre (w = 1510..1555m) for Rond-Point du Bateau & 90° turn
 * - Gentle rise through El Arsa (w = 1584..1760m) leading seamlessly onto Montée Kharouba viaduct (+10.5m)
 * - Level +10.5m Kharouba plateau descending smoothly to 0m before the next loop
 */
export function terrainHeightAt(z: number): number {
  if (z >= -16) return 0;
  const d = -z;
  const w = ((d % TOTAL_CYCLE_METERS) + TOTAL_CYCLE_METERS) % TOTAL_CYCLE_METERS;

  const hillEnv =
    THREE.MathUtils.smoothstep(w, 16, 85) *
    (1 - THREE.MathUtils.smoothstep(w, 1488, 1528));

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

  // Gentle inland Arsa street slope (0 -> +1.1m) feeding smoothly into Montée viaduct (+10.5m)
  const arsaRise = THREE.MathUtils.smoothstep(w, 1590, 1756) * 1.1;
  const climb = THREE.MathUtils.smoothstep(w, 1758, 1974);
  const descend = 1 - THREE.MathUtils.smoothstep(w, 2178, 2266);
  const bridge = arsaRise * descend + climb * descend * 9.4;

  return Math.max(0, hills + bridge);
}

export function terrainSlopeAt(z: number): number {
  const eps = 0.5;
  return (terrainHeightAt(z - eps) - terrainHeightAt(z + eps)) / (2 * eps);
}

/**
 * Horizontal micro S-curve X offset strictly along Route du Littoral (w = 770..1298m).
 * Keeps macro road direction heading North (-Z) along the coastline.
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

// ============================================================================
// Global 3D Track Spine Transform (supports 90° Right Virage into El Arsa!)
// ============================================================================
// Track turn anchors (w in meters along one cycle 0..2288m):
//   0 .. 1552 : Coastal North (-Z) through Historic, Modern, Sablettes, Corniche, Salamandre (to Boat Rond-Point)
// 1552 .. 1584 : 32m smooth clothoid 90° RIGHT VIRAGE (yaw 0 -> -PI/2, turning inland +X)
// 1584 .. 1746 : Straight +X El Arsa Boulevard (yaw = -PI/2)
// 1746 .. 1778 : 32m smooth 90° LEFT curve (yaw -PI/2 -> 0, heading North onto Montée viaduct)
// 1778 .. 2266 : Sweeping return curve across Montée & Kharouba returning wx cleanly to 0.000m
// 2266 .. 2288 : Straight exit into next cycle's Historic Mosta (wx = 0, yaw = 0)

const VIRAGE_START = 1552;
const VIRAGE_END = 1584;
const ARSA_EXIT_START = 1746;
const ARSA_EXIT_END = 1778;
const RETURN_START = 1778;
const RETURN_END = 2266;

function clothoidAngle(t: number): number {
  const c = THREE.MathUtils.clamp(t, 0, 1);
  return c - Math.sin(Math.PI * 2 * c) / (Math.PI * 2);
}

function solveReturnAmp(): number {
  const steps = 480;
  const ds = (RETURN_END - RETURN_START) / steps;
  // Integrate Eastward (+X) offset before RETURN_START
  let eastOffset = 0;
  const preSteps = 400;
  const dsPre = (ARSA_EXIT_END - VIRAGE_START) / preSteps;
  for (let i = 0; i < preSteps; i++) {
    const w = VIRAGE_START + (i + 0.5) * dsPre;
    let y = -Math.PI / 2;
    if (w < VIRAGE_END) {
      y = -(Math.PI / 2) * clothoidAngle((w - VIRAGE_START) / (VIRAGE_END - VIRAGE_START));
    } else if (w > ARSA_EXIT_START) {
      y = -(Math.PI / 2) * (1 - clothoidAngle((w - ARSA_EXIT_START) / (ARSA_EXIT_END - ARSA_EXIT_START)));
    }
    eastOffset += -Math.sin(y) * dsPre;
  }

  // Binary search peak return yaw amplitude A in (0, 1.45) rad so integral(-sin(A * bump)) === -eastOffset
  let lo = 0.2;
  let hi = 1.45;
  for (let iter = 0; iter < 32; iter++) {
    const mid = 0.5 * (lo + hi);
    let dx = 0;
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps;
      const yaw = mid * 0.5 * (1 - Math.cos(Math.PI * 2 * t));
      dx += -Math.sin(yaw) * ds;
    }
    if (eastOffset + dx > 0) lo = mid;
    else hi = mid;
  }
  return 0.5 * (lo + hi);
}

const RETURN_YAW_AMP = solveReturnAmp();

function rawMacroYaw(w: number): number {
  if (w <= VIRAGE_START || w >= RETURN_END) return 0;
  if (w < VIRAGE_END) {
    return -(Math.PI / 2) * clothoidAngle((w - VIRAGE_START) / (VIRAGE_END - VIRAGE_START));
  }
  if (w <= ARSA_EXIT_START) {
    return -Math.PI / 2;
  }
  if (w < ARSA_EXIT_END) {
    return -(Math.PI / 2) * (1 - clothoidAngle((w - ARSA_EXIT_START) / (ARSA_EXIT_END - ARSA_EXIT_START)));
  }
  const t = (w - RETURN_START) / (RETURN_END - RETURN_START);
  return RETURN_YAW_AMP * 0.5 * (1 - Math.cos(Math.PI * 2 * t));
}

const TABLE_SAMPLES = TOTAL_CYCLE_METERS; // 1.0m exact spacing
const macroXTable = new Float64Array(TABLE_SAMPLES + 1);
const macroZTable = new Float64Array(TABLE_SAMPLES + 1);
const macroYawTable = new Float64Array(TABLE_SAMPLES + 1);

(() => {
  let cx = 0;
  let cz = 0;
  macroXTable[0] = 0;
  macroZTable[0] = 0;
  macroYawTable[0] = 0;

  const subSteps = 8;
  const subDs = 1 / subSteps;
  for (let i = 0; i < TABLE_SAMPLES; i++) {
    for (let k = 0; k < subSteps; k++) {
      const wMid = i + (k + 0.5) * subDs;
      const yaw = rawMacroYaw(wMid);
      cx += -Math.sin(yaw) * subDs;
      cz += -Math.cos(yaw) * subDs;
    }
    macroXTable[i + 1] = cx;
    macroZTable[i + 1] = cz;
    macroYawTable[i + 1] = rawMacroYaw(i + 1);
  }
  // Clamp exact cycle closure (residual from discretization is sub-millimeter)
  macroXTable[TABLE_SAMPLES] = 0;
  macroYawTable[TABLE_SAMPLES] = 0;
})();

export const CYCLE_ADVANCE_Z = -macroZTable[TABLE_SAMPLES]; // ~2054m world -Z per 2288m cycle

export interface TrackPose {
  wx: number;
  wy: number;
  wz: number;
  yaw: number;
  macroYaw: number;
}

const _sharedPose: TrackPose = { wx: 0, wy: 0, wz: 0, yaw: 0, macroYaw: 0 };

/**
 * Maps longitudinal track coordinate (`trackZ = -distanceMeters`) to exact 3D world pose
 * (`wx, wy, wz, yaw` + `macroYaw`). Zero allocations when `out` is reused or default scratch used.
 */
export function trackPoseAt(trackZ: number, out: TrackPose = _sharedPose): TrackPose {
  const s = -trackZ;
  if (s <= 0) {
    out.wx = 0;
    out.wy = 0;
    out.wz = trackZ;
    out.yaw = 0;
    out.macroYaw = 0;
    return out;
  }

  const cycleIdx = Math.floor(s / TOTAL_CYCLE_METERS);
  const w = s - cycleIdx * TOTAL_CYCLE_METERS;
  const idx = Math.min(TABLE_SAMPLES - 1, Math.floor(w));
  const frac = w - idx;

  const baseMx = macroXTable[idx] + (macroXTable[idx + 1] - macroXTable[idx]) * frac;
  const baseMz = macroZTable[idx] + (macroZTable[idx + 1] - macroZTable[idx]) * frac;
  const mYaw = macroYawTable[idx] + (macroYawTable[idx + 1] - macroYawTable[idx]) * frac;

  const microX = roadCenterXAt(trackZ);
  const microYaw = microX !== 0 || (w >= 769 && w <= 1299) ? -Math.atan(roadCurveSlopeAt(trackZ)) : 0;

  out.wx = baseMx + microX;
  out.wy = terrainHeightAt(trackZ);
  out.wz = baseMz - cycleIdx * CYCLE_ADVANCE_Z;
  out.yaw = mYaw + microYaw;
  out.macroYaw = mYaw;
  return out;
}

export function macroYawAt(trackZ: number): number {
  const s = -trackZ;
  if (s <= 0) return 0;
  const w = s % TOTAL_CYCLE_METERS;
  const idx = Math.min(TABLE_SAMPLES - 1, Math.floor(w));
  const frac = w - idx;
  return macroYawTable[idx] + (macroYawTable[idx + 1] - macroYawTable[idx]) * frac;
}

const _pSeg: TrackPose = { wx: 0, wy: 0, wz: 0, yaw: 0, macroYaw: 0 };
const _pItem: TrackPose = { wx: 0, wy: 0, wz: 0, yaw: 0, macroYaw: 0 };

/**
 * Places a scenery object at exact track coordinates `(segCenterZ + localZ, localX, localY)`
 * inside a rotated/translated `WorldSegment.sceneryGroup` so curved segments & viaducts weld seamlessly.
 */
export function placeInSegmentFrame(
  obj: THREE.Object3D,
  segCenterZ: number,
  localX: number,
  localY: number,
  localZ: number,
  extraYaw = 0,
  extraPitch = 0
) {
  trackPoseAt(segCenterZ, _pSeg);
  trackPoseAt(segCenterZ + localZ, _pItem);

  const worldX = _pItem.wx + localX * Math.cos(_pItem.yaw);
  const worldZ = _pItem.wz - localX * Math.sin(_pItem.yaw);
  const dx = worldX - _pSeg.wx;
  const dz = worldZ - _pSeg.wz;

  const cosC = Math.cos(_pSeg.macroYaw);
  const sinC = Math.sin(_pSeg.macroYaw);

  obj.position.set(
    dx * cosC - dz * sinC,
    (_pItem.wy - _pSeg.wy) + localY,
    dx * sinC + dz * cosC
  );
  obj.rotation.set(extraPitch, (_pItem.yaw - _pSeg.macroYaw) + extraYaw, 0, 'YXZ');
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
    case 'arsa':
      buildArsaScenery(container, segIndex);
      break;
    case 'montee':
      buildMonteeScenery(container, segIndex);
      break;
    case 'kharouba':
      buildKharoubaScenery(container, segIndex);
      break;
  }
}
