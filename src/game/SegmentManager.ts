import * as THREE from 'three';
import { ROAD_WIDTH, SEGMENT_LENGTH, ZoneId } from './GameState';
import {
  TrackPose,
  getZoneAtDistance,
  getZoneLocalSeg,
  populateZoneScenery,
  trackPoseAt,
} from '../world/MostaWorld';
import { disposeArsaCache } from '../world/Arsa';
import { disposeBuildingGeneratorCache } from '../world/BuildingGenerator';
import { disposeCornicheRoadCache } from '../world/CornicheRoad';
import { disposeEverestLandmarkCache } from '../world/EverestAcademyLandmark';
import { disposeJame3BadrCache } from '../world/Jame3BadrLandmark';
import { disposeKharoubaPortailleCache } from '../world/KharoubaPortaille';
import { disposeMonteeCache } from '../world/Montee';
import { disposeSablettesCache } from '../world/Sablettes';
import { disposeSablettesLandmarkCache } from '../world/SablettesLandmarks';
import { disposeSalamandreCache } from '../world/Salamandre';
import { disposeSalamandreLandmarkCache } from '../world/SalamandreLandmark';
import { disposeSalamandrePortCache } from '../world/SalamandrePort';
import { disposeStreetFlagsCache } from '../world/AlgerianStreetFlags';
import { textureLibrary } from '../world/ProceduralTextures';

interface WorldSegment {
  group: THREE.Group;
  sceneryGroup: THREE.Group;
  roadMesh: THREE.Mesh;
  curbL: THREE.Mesh;
  curbR: THREE.Mesh;
  sidewalkL: THREE.Mesh;
  sidewalkR: THREE.Mesh;
  segIndex: number;
  zoneId: ZoneId;
  centerZ: number;
}

const SEGMENTS_COUNT = 8; // 8 * 44m = 352m rolling corridor

/**
 * Generates subdivided plane/box ribbons along Z so segments seamlessly conform
 * to Mostaganem's rolling coastal hills with zero gaps between consecutive segments.
 */
function createSubdividedRibbonGeo(
  width: number,
  height: number,
  length: number,
  zSegments = 11
): THREE.BoxGeometry {
  return new THREE.BoxGeometry(width, height, length, 1, 1, zSegments);
}

const _segPoseC: TrackPose = { wx: 0, wy: 0, wz: 0, yaw: 0, macroYaw: 0 };
const _segPoseV: TrackPose = { wx: 0, wy: 0, wz: 0, yaw: 0, macroYaw: 0 };

function conformGeometryToTerrain(
  geo: THREE.BufferGeometry,
  basePositions: Float32Array,
  segCenterZ: number,
  baseYOffset: number,
  meshOffsetX: number
) {
  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const arr = posAttr.array as Float32Array;
  trackPoseAt(segCenterZ, _segPoseC);
  const cosC = Math.cos(_segPoseC.macroYaw);
  const sinC = Math.sin(_segPoseC.macroYaw);

  for (let i = 0; i < arr.length; i += 3) {
    const bx = basePositions[i];
    const by = basePositions[i + 1];
    const bz = basePositions[i + 2];
    const trackZ = segCenterZ + bz;
    trackPoseAt(trackZ, _segPoseV);

    const latX = meshOffsetX + bx;
    const worldX = _segPoseV.wx + latX * Math.cos(_segPoseV.yaw);
    const worldZ = _segPoseV.wz - latX * Math.sin(_segPoseV.yaw);
    const dx = worldX - _segPoseC.wx;
    const dz = worldZ - _segPoseC.wz;

    arr[i] = dx * cosC - dz * sinC - meshOffsetX;
    arr[i + 1] = by + baseYOffset + (_segPoseV.wy - _segPoseC.wy);
    arr[i + 2] = dx * sinC + dz * cosC;
  }
  posAttr.needsUpdate = true;
  geo.computeVertexNormals();
}

export class SegmentManager {
  public readonly container = new THREE.Group();
  private segments: WorldSegment[] = [];

  private roadMat: THREE.MeshStandardMaterial;
  private curbMat: THREE.MeshStandardMaterial;
  private sidewalkMat: THREE.MeshStandardMaterial;

  // Store rest-pose vertex buffers for fast hill conformance
  private roadBasePos: Float32Array;
  private curbBasePos: Float32Array;
  private swBasePos: Float32Array;

  constructor() {
    const roadPbr = textureLibrary.getRoadPBR();
    this.roadMat = new THREE.MeshStandardMaterial({
      map: roadPbr.map,
      normalMap: roadPbr.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: roadPbr.roughnessMap,
      roughness: 0.92,
      metalness: 0.14,
      envMapIntensity: 1.15,
    });
    this.curbMat = new THREE.MeshStandardMaterial({
      map: textureLibrary.getCurbTexture(),
      roughness: 0.72,
    });
    const swPbr = textureLibrary.getSidewalkPBR();
    this.sidewalkMat = new THREE.MeshStandardMaterial({
      map: swPbr.map,
      normalMap: swPbr.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: swPbr.roughnessMap,
      roughness: 0.88,
    });

    const refRoad = createSubdividedRibbonGeo(ROAD_WIDTH, 0.24, SEGMENT_LENGTH, 16);
    this.roadBasePos = new Float32Array(refRoad.attributes.position.array);
    refRoad.dispose();

    const refCurb = createSubdividedRibbonGeo(0.32, 0.3, SEGMENT_LENGTH, 16);
    this.curbBasePos = new Float32Array(refCurb.attributes.position.array);
    refCurb.dispose();

    const refSw = createSubdividedRibbonGeo(3.8, 0.28, SEGMENT_LENGTH, 16);
    this.swBasePos = new Float32Array(refSw.attributes.position.array);
    refSw.dispose();

    this.initSegments();
  }

  private initSegments() {
    for (let i = 0; i < SEGMENTS_COUNT; i++) {
      const roadGeo = createSubdividedRibbonGeo(ROAD_WIDTH, 0.24, SEGMENT_LENGTH, 16);
      const roadMesh = new THREE.Mesh(roadGeo, this.roadMat);
      roadMesh.receiveShadow = true;

      const curbLGeo = createSubdividedRibbonGeo(0.32, 0.3, SEGMENT_LENGTH, 16);
      const curbL = new THREE.Mesh(curbLGeo, this.curbMat);
      curbL.position.x = -(ROAD_WIDTH / 2 + 0.16);
      curbL.receiveShadow = true;

      const curbRGeo = createSubdividedRibbonGeo(0.32, 0.3, SEGMENT_LENGTH, 16);
      const curbR = new THREE.Mesh(curbRGeo, this.curbMat);
      curbR.position.x = ROAD_WIDTH / 2 + 0.16;
      curbR.receiveShadow = true;

      const swLGeo = createSubdividedRibbonGeo(3.8, 0.28, SEGMENT_LENGTH, 16);
      const sidewalkL = new THREE.Mesh(swLGeo, this.sidewalkMat);
      sidewalkL.position.x = -(ROAD_WIDTH / 2 + 0.32 + 1.9);
      sidewalkL.receiveShadow = true;

      const swRGeo = createSubdividedRibbonGeo(3.8, 0.28, SEGMENT_LENGTH, 16);
      const sidewalkR = new THREE.Mesh(swRGeo, this.sidewalkMat);
      sidewalkR.position.x = ROAD_WIDTH / 2 + 0.32 + 1.9;
      sidewalkR.receiveShadow = true;

      const sceneryGroup = new THREE.Group();
      const group = new THREE.Group();
      group.add(roadMesh, curbL, curbR, sidewalkL, sidewalkR, sceneryGroup);
      this.container.add(group);

      this.segments.push({
        group,
        sceneryGroup,
        roadMesh,
        curbL,
        curbR,
        sidewalkL,
        sidewalkR,
        segIndex: -999,
        zoneId: 'historic',
        centerZ: 0,
      });
    }
    this.reset(0);
  }

  private configureSegment(seg: WorldSegment, segIndex: number) {
    // segIndex 0 sits around z = 0, segIndex 1 at z = -44, segIndex 2 at z = -88, etc.
    const centerZ = -segIndex * SEGMENT_LENGTH;
    const distance = Math.max(0, -centerZ);
    const { zone } = getZoneAtDistance(distance);

    seg.segIndex = segIndex;
    seg.centerZ = centerZ;
    trackPoseAt(centerZ, _segPoseC);
    seg.group.position.set(_segPoseC.wx, _segPoseC.wy, _segPoseC.wz);
    seg.group.rotation.y = _segPoseC.macroYaw;

    const sabLocal = getZoneLocalSeg('sablettes', segIndex);
    const salLocal = getZoneLocalSeg('salamandre', segIndex);
    const modLocal = getZoneLocalSeg('modern', segIndex);
    const isSablettesRoundabout = zone === 'sablettes' && (sabLocal === 0 || sabLocal === 5);
    const isSalamandreRoundabout = zone === 'salamandre' && salLocal === 5;
    const isJame3BadrPlaza = zone === 'modern' && modLocal === 2;
    const isCustomTrimZone = zone === 'corniche' || isSablettesRoundabout || isSalamandreRoundabout;

    // Hide generic road-edge ribbons wherever coastal promenades or custom road trims replace them
    seg.sidewalkL.visible = zone !== 'sablettes' && zone !== 'salamandre' && zone !== 'corniche';
    seg.curbL.visible = zone !== 'salamandre' && !isCustomTrimZone;
    seg.sidewalkR.visible = !isCustomTrimZone && !isJame3BadrPlaza;
    seg.curbR.visible = !isCustomTrimZone && !isJame3BadrPlaza;

    conformGeometryToTerrain(seg.roadMesh.geometry, this.roadBasePos, centerZ, -0.12, 0);
    conformGeometryToTerrain(seg.curbL.geometry, this.curbBasePos, centerZ, 0.02, seg.curbL.position.x);
    conformGeometryToTerrain(seg.curbR.geometry, this.curbBasePos, centerZ, 0.02, seg.curbR.position.x);
    conformGeometryToTerrain(seg.sidewalkL.geometry, this.swBasePos, centerZ, 0.02, seg.sidewalkL.position.x);
    conformGeometryToTerrain(seg.sidewalkR.geometry, this.swBasePos, centerZ, 0.02, seg.sidewalkR.position.x);

    // Rebuild scenery cleanly for this segment & zone
    while (seg.sceneryGroup.children.length > 0) {
      seg.sceneryGroup.remove(seg.sceneryGroup.children[0]);
    }
    seg.zoneId = zone;
    populateZoneScenery(seg.sceneryGroup, zone, segIndex);
  }

  public reset(playerZ = 0) {
    const startIdx = Math.floor(-playerZ / SEGMENT_LENGTH) - 1;
    const needed = new Set<number>();
    for (let i = 0; i < SEGMENTS_COUNT; i++) {
      needed.add(startIdx + i);
    }

    const toConfigure: WorldSegment[] = [];
    for (const seg of this.segments) {
      if (needed.has(seg.segIndex)) {
        needed.delete(seg.segIndex);
      } else {
        toConfigure.push(seg);
      }
    }

    let idxIter = 0;
    const missingIndices = Array.from(needed);
    for (const seg of toConfigure) {
      this.configureSegment(seg, missingIndices[idxIter++]);
    }
  }

  public update(playerZ: number) {
    // Player runs toward -Z. Any segment whose front edge is > 38m behind playerZ gets recycled ahead.
    let maxSegIdx = -Infinity;
    for (const s of this.segments) {
      if (s.segIndex > maxSegIdx) maxSegIdx = s.segIndex;
    }

    for (const seg of this.segments) {
      if (seg.centerZ - SEGMENT_LENGTH / 2 > playerZ + 38) {
        maxSegIdx += 1;
        this.configureSegment(seg, maxSegIdx);
      }
    }
  }

  public dispose() {
    for (const seg of this.segments) {
      seg.roadMesh.geometry.dispose();
      seg.curbL.geometry.dispose();
      seg.curbR.geometry.dispose();
      seg.sidewalkL.geometry.dispose();
      seg.sidewalkR.geometry.dispose();
    }
    this.roadMat.dispose();
    this.curbMat.dispose();
    this.sidewalkMat.dispose();
    disposeBuildingGeneratorCache();
    disposeCornicheRoadCache();
    disposeMonteeCache();
    disposeKharoubaPortailleCache();
    disposeEverestLandmarkCache();
    disposeJame3BadrCache();
    disposeSablettesCache();
    disposeSablettesLandmarkCache();
    disposeSalamandreCache();
    disposeSalamandreLandmarkCache();
    disposeArsaCache();
    disposeSalamandrePortCache();
    disposeStreetFlagsCache();
  }
}
