import * as THREE from 'three';
import { SEGMENT_LENGTH } from '../game/GameState';
import {
  bakeAndMergeGroup,
  createCoastalStreetlight,
  createMostaBuilding,
  createPalmTree,
} from './BuildingGenerator';
import { terrainHeightAt, terrainSlopeAt } from './MostaWorld';
import { textureLibrary } from './ProceduralTextures';

const concreteMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.86 });
const darkConcreteMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9 });
const steelRailMat = new THREE.MeshStandardMaterial({
  color: 0x64748b,
  roughness: 0.35,
  metalness: 0.72,
});
const abutmentStoneMat = new THREE.MeshStandardMaterial({ color: 0xb0a493, roughness: 0.92 });
const valleyGrassMat = new THREE.MeshStandardMaterial({ color: 0x5c7f47, roughness: 0.95 });
const gantrySteelMat = new THREE.MeshStandardMaterial({
  color: 0x334155,
  roughness: 0.4,
  metalness: 0.75,
});

const valleyFloorGeo = new THREE.PlaneGeometry(210, SEGMENT_LENGTH + 2);

let bayProto: THREE.Group | null = null;
let pierProto: THREE.Group | null = null;
let abutmentProto: THREE.Group | null = null;
let gantryProto: THREE.Group | null = null;
let gantrySignMat: THREE.MeshStandardMaterial | null = null;

function getBridgeBayProto(): THREE.Group {
  if (bayProto) return bayProto.clone(true);

  const g = new THREE.Group();

  // Thick concrete box-girder deck under the road & sidewalks
  const girder = new THREE.Mesh(new THREE.BoxGeometry(17.6, 1.05, 5.62), darkConcreteMat);
  girder.position.set(0, -0.66, 0);
  girder.receiveShadow = true;
  g.add(girder);

  const spine = new THREE.Mesh(new THREE.BoxGeometry(10.6, 1.15, 5.62), concreteMat);
  spine.position.set(0, -1.35, 0);
  g.add(spine);

  // Left & right bridge edge concrete parapets + twin steel safety railings
  [-8.68, 8.68].forEach((px) => {
    const edgeBeam = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.55, 5.62), concreteMat);
    edgeBeam.position.set(px, -0.18, 0);
    edgeBeam.castShadow = true;
    edgeBeam.receiveShadow = true;
    g.add(edgeBeam);

    const parapetWall = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.72, 5.62), concreteMat);
    parapetWall.position.set(px, 0.38, 0);
    parapetWall.castShadow = true;
    g.add(parapetWall);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 5.62), darkConcreteMat);
    cap.position.set(px, 0.76, 0);
    g.add(cap);

    // Double horizontal steel bridge guardrails above concrete parapet
    [1.04, 1.34].forEach((ry) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 5.62), steelRailMat);
      rail.position.set(px, ry, 0);
      g.add(rail);
    });

    [-1.8, 0, 1.8].forEach((pz) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.66, 0.1), steelRailMat);
      post.position.set(px, 1.08, pz);
      g.add(post);
    });
  });

  bayProto = bakeAndMergeGroup(g);
  return bayProto.clone(true);
}

function getViaductPierProto(): THREE.Group {
  if (pierProto) return pierProto.clone(true);

  const g = new THREE.Group();

  // Wide hammerhead cap beam directly beneath bridge deck
  const capBeam = new THREE.Mesh(new THREE.BoxGeometry(15.2, 1.25, 1.85), darkConcreteMat);
  capBeam.position.set(0, -1.9, 0);
  capBeam.castShadow = true;
  g.add(capBeam);

  // Twin heavy chamfered viaduct columns descending deep to valley floor
  [-5.1, 5.1].forEach((cx) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 18.0, 8), concreteMat);
    col.position.set(cx, -11.2, 0);
    col.castShadow = true;
    col.receiveShadow = true;
    g.add(col);
  });

  // Cross strut tie beam connecting columns
  const tie = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.85, 1.1), darkConcreteMat);
  tie.position.set(0, -7.8, 0);
  g.add(tie);

  pierProto = bakeAndMergeGroup(g);
  return pierProto.clone(true);
}

function getAbutmentProto(): THREE.Group {
  if (abutmentProto) return abutmentProto.clone(true);

  const g = new THREE.Group();
  [-8.6, 8.6].forEach((ax) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(1.1, 10.0, 5.6), abutmentStoneMat);
    wall.position.set(ax, -5.0, 0);
    wall.receiveShadow = true;
    g.add(wall);
  });
  abutmentProto = bakeAndMergeGroup(g);
  return abutmentProto.clone(true);
}

function getBridgeGantryProto(): THREE.Group {
  if (gantryProto) return gantryProto.clone(true);

  const g = new THREE.Group();
  [-8.65, 8.65].forEach((gx) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 6.8, 8), gantrySteelMat);
    leg.position.set(gx, 3.4, 0);
    leg.castShadow = true;
    g.add(leg);
  });

  const beam = new THREE.Mesh(new THREE.BoxGeometry(17.6, 0.36, 0.42), gantrySteelMat);
  beam.position.set(0, 6.75, 0);
  beam.castShadow = true;
  g.add(beam);

  if (!gantrySignMat) {
    const tex = textureLibrary.getSignTexture(
      '↑  KHAROUBA  •  FORÊT & VILLE',
      '#0f5132',
      '#f8fafc'
    );
    gantrySignMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.32 });
  }

  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(10.6, 1.55, 0.24), gantrySignMat);
  signBoard.position.set(0, 6.95, 0.14);
  signBoard.castShadow = true;
  g.add(signBoard);

  gantryProto = bakeAndMergeGroup(g);
  return gantryProto.clone(true);
}

export function buildViaductDeckAndPiers(
  container: THREE.Group,
  segIndex: number,
  options: { isApproach?: boolean; withGantry?: boolean; withLowerValley?: boolean } = {}
) {
  const centerZ = -segIndex * SEGMENT_LENGTH;
  const centerY = terrainHeightAt(centerZ);

  // 8 conformed bridge deck & parapet bays (zero gap on climb/descent curves)
  const bayCount = 8;
  const bayStep = SEGMENT_LENGTH / bayCount; // 5.5m
  for (let i = 0; i < bayCount; i++) {
    const dz = -SEGMENT_LENGTH / 2 + bayStep * (i + 0.5);
    const wz = centerZ + dz;
    const localY = terrainHeightAt(wz) - centerY;
    const pitch = Math.atan(terrainSlopeAt(wz));

    const bay = getBridgeBayProto();
    bay.position.set(0, localY, dz);
    bay.rotation.x = pitch;
    container.add(bay);

    if (options.isApproach) {
      const abut = getAbutmentProto();
      abut.position.set(0, localY, dz);
      abut.rotation.x = pitch;
      container.add(abut);
    }
  }

  // Heavy viaduct piers & arched highway streetlights
  [-11, 11].forEach((pz) => {
    const wz = centerZ + pz;
    const localY = terrainHeightAt(wz) - centerY;
    const pitch = Math.atan(terrainSlopeAt(wz));

    if (!options.isApproach) {
      const pier = getViaductPierProto();
      pier.position.set(0, localY, pz);
      container.add(pier);
    }

    const lampL = createCoastalStreetlight(false);
    lampL.position.set(-8.45, localY + 0.45, pz);
    lampL.rotation.x = pitch;

    const lampR = createCoastalStreetlight(true);
    lampR.position.set(8.45, localY + 0.45, pz);
    lampR.rotation.x = pitch;

    container.add(lampL, lampR);
  });

  if (options.withGantry) {
    const gz = -12;
    const wz = centerZ + gz;
    const localY = terrainHeightAt(wz) - centerY;
    const gantry = getBridgeGantryProto();
    gantry.position.set(0, localY, gz);
    container.add(gantry);
  }

  // Lower ground valley visible beneath the elevated viaduct
  if (options.withLowerValley && centerY > 1.2) {
    const valleyLocalY = -centerY - 0.5;
    const floor = new THREE.Mesh(valleyFloorGeo, valleyGrassMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, valleyLocalY, 0);
    floor.receiveShadow = true;
    container.add(floor);

    [-14, 14].forEach((tz, idx) => {
      const palmL = createPalmTree(8.5);
      palmL.position.set(-15.5 - idx * 3, valleyLocalY, tz);
      const palmR = createPalmTree(8.5);
      palmR.position.set(16.0 + idx * 3, valleyLocalY, -tz);
      container.add(palmL, palmR);
    });

    if (segIndex % 2 === 0) {
      const houseR = createMostaBuilding({
        width: 11.5,
        depth: 7.5,
        height: 8.5,
        style: 'coastal',
        wallColor: 'cream',
      });
      houseR.rotation.y = -Math.PI / 2;
      houseR.position.set(25, valleyLocalY, 0);
      container.add(houseR);
    }
  }
}

export function buildMonteeScenery(container: THREE.Group, segIndex: number) {
  const localSeg = ((segIndex % 6) + 6) % 6;
  buildViaductDeckAndPiers(container, segIndex, {
    isApproach: localSeg === 0,
    withGantry: localSeg === 0,
    withLowerValley: localSeg >= 1,
  });
}

export function disposeMonteeCache() {
  const disposeGroup = (g: THREE.Group | null) => {
    if (!g) return;
    g.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).geometry.dispose();
      }
    });
  };
  disposeGroup(bayProto);
  bayProto = null;
  disposeGroup(pierProto);
  pierProto = null;
  disposeGroup(abutmentProto);
  abutmentProto = null;
  disposeGroup(gantryProto);
  gantryProto = null;
  if (gantrySignMat) {
    gantrySignMat.dispose();
    gantrySignMat = null;
  }
}
