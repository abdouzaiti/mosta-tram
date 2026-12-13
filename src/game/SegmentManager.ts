import * as THREE from 'three';
import { ROAD_WIDTH, SEGMENT_LENGTH, ZoneId } from './GameState';
import {
  getZoneAtDistance,
  populateZoneScenery,
  roadCenterXAt,
  roadCurveSlopeAt,
  terrainHeightAt,
} from '../world/MostaWorld';
import { disposeBuildingGeneratorCache } from '../world/BuildingGenerator';
import { disposeCornicheRoadCache } from '../world/CornicheRoad';
import { disposeEverestLandmarkCache } from '../world/EverestAcademyLandmark';
import { disposeKharoubaPortailleCache } from '../world/KharoubaPortaille';
import { disposeMonteeCache } from '../world/Montee';
import { disposeSablettesCache } from '../world/Sablettes';
import { disposeSablettesLandmarkCache } from '../world/SablettesLandmarks';
import { disposeSalamandreCache } from '../world/Salamandre';
import { disposeSalamandreLandmarkCache } from '../world/SalamandreLandmark';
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

function conformGeometryToTerrain(
  geo: THREE.BufferGeometry,
  basePositions: Float32Array,
  segCenterZ: number,
  baseYOffset: number,
  meshOffsetX: number
) {
  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const arr = posAttr.array as Float32Array;
  const centerTerrainY = terrainHeightAt(segCenterZ);
  const centerCurveX = roadCenterXAt(segCenterZ);

  for (let i = 0; i < arr.length; i += 3) {
    const bx = basePositions[i];
    const by = basePositions[i + 1];
    const bz = basePositions[i + 2];
    const worldZ = segCenterZ + bz;
    const deltaY = terrainHeightAt(worldZ) - centerTerrainY;
    const deltaX = roadCenterXAt(worldZ) - centerCurveX;
    const yaw = -Math.atan(roadCurveSlopeAt(worldZ));
    const latX = meshOffsetX + bx;

    arr[i] = deltaX + (latX * Math.cos(yaw) - meshOffsetX);
    arr[i + 1] = by + baseYOffset + deltaY;
    arr[i + 2] = bz - latX * Math.sin(yaw);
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

    const refRoad = createSubdividedRibbonGeo(ROAD_WIDTH, 0.24, SEGMENT_LENGTH, 22);
    this.roadBasePos = new Float32Array(refRoad.attributes.position.array);
    refRoad.dispose();

    const refCurb = createSubdividedRibbonGeo(0.32, 0.3, SEGMENT_LENGTH, 22);
    this.curbBasePos = new Float32Array(refCurb.attributes.position.array);
    refCurb.dispose();

    const refSw = createSubdividedRibbonGeo(3.8, 0.28, SEGMENT_LENGTH, 22);
    this.swBasePos = new Float32Array(refSw.attributes.position.array);
    refSw.dispose();

    this.initSegments();
  }

  private initSegments() {
    for (let i = 0; i < SEGMENTS_COUNT; i++) {
      const roadGeo = createSubdividedRibbonGeo(ROAD_WIDTH, 0.24, SEGMENT_LENGTH, 22);
      const roadMesh = new THREE.Mesh(roadGeo, this.roadMat);
      roadMesh.receiveShadow = true;

      const curbLGeo = createSubdividedRibbonGeo(0.32, 0.3, SEGMENT_LENGTH, 22);
      const curbL = new THREE.Mesh(curbLGeo, this.curbMat);
      curbL.position.x = -(ROAD_WIDTH / 2 + 0.16);
      curbL.receiveShadow = true;

      const curbRGeo = createSubdividedRibbonGeo(0.32, 0.3, SEGMENT_LENGTH, 22);
      const curbR = new THREE.Mesh(curbRGeo, this.curbMat);
      curbR.position.x = ROAD_WIDTH / 2 + 0.16;
      curbR.receiveShadow = true;

      const swLGeo = createSubdividedRibbonGeo(3.8, 0.28, SEGMENT_LENGTH, 22);
      const sidewalkL = new THREE.Mesh(swLGeo, this.sidewalkMat);
      sidewalkL.position.x = -(ROAD_WIDTH / 2 + 0.32 + 1.9);
      sidewalkL.receiveShadow = true;

      const swRGeo = createSubdividedRibbonGeo(3.8, 0.28, SEGMENT_LENGTH, 22);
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
    seg.group.position.set(roadCenterXAt(centerZ), terrainHeightAt(centerZ), centerZ);

    const localSeg = ((segIndex % 6) + 6) % 6;
    const isSablettesRoundabout = zone === 'sablettes' && (localSeg === 0 || localSeg === 5);
    const isCustomTrimZone = zone === 'corniche' || isSablettesRoundabout;

    // Hide generic road-edge ribbons wherever coastal promenades or custom road trims replace them
    seg.sidewalkL.visible = zone !== 'sablettes' && zone !== 'salamandre' && zone !== 'corniche';
    seg.curbL.visible = zone !== 'salamandre' && !isCustomTrimZone;
    seg.sidewalkR.visible = !isCustomTrimZone;
    seg.curbR.visible = !isCustomTrimZone;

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
    disposeSablettesCache();
    disposeSablettesLandmarkCache();
    disposeSalamandreCache();
    disposeSalamandreLandmarkCache();
    disposeStreetFlagsCache();
  }
}
