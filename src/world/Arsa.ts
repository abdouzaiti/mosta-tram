import * as THREE from 'three';
import { SEGMENT_LENGTH } from '../game/GameState';
import { createAlgerianStreetFlagGarland } from './AlgerianStreetFlags';
import {
  bakeAndMergeGroup,
  createBoulevardTree,
  createCoastalStreetlight,
  createMostaBuilding,
  createPalmTree,
} from './BuildingGenerator';
import { getZoneLocalSeg, placeInSegmentFrame } from './MostaWorld';
import { textureLibrary } from './ProceduralTextures';

const arsaGroundMat = new THREE.MeshStandardMaterial({ color: 0xa69b8a, roughness: 0.94 });
const arsaPaverMat = new THREE.MeshStandardMaterial({ color: 0xd6c7ae, roughness: 0.86 });
const guardrailSteelMat = new THREE.MeshStandardMaterial({
  color: 0xcbd5e1,
  roughness: 0.35,
  metalness: 0.7,
});
const chevronRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
const chevronWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
const awningRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.7 });
const awningGreenMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.7 });
const awningGoldMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7 });
const gantryDarkMat = new THREE.MeshStandardMaterial({
  color: 0x334155,
  roughness: 0.4,
  metalness: 0.72,
});

const sideGroundGeo = new THREE.BoxGeometry(52, 0.22, SEGMENT_LENGTH + 0.5);
const marketTrimGeo = new THREE.BoxGeometry(5.6, 0.16, SEGMENT_LENGTH);

let arsaEntrySignMat: THREE.MeshStandardMaterial | null = null;
let arsaMonteeSignMat: THREE.MeshStandardMaterial | null = null;
let arsaGateProto: THREE.Group | null = null;
let monteeGateProto: THREE.Group | null = null;
let chevronPostProto: THREE.Group | null = null;
let marketStallProto: THREE.Group | null = null;

function getChevronPostProto(): THREE.Group {
  if (chevronPostProto) return chevronPostProto.clone(true);

  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.45, 6), gantryDarkMat);
  post.position.y = 0.72;
  post.castShadow = true;

  const board = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.62, 0.08), chevronWhiteMat);
  board.position.set(0, 1.25, 0);
  board.castShadow = true;

  const stripe1 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.56, 0.095), chevronRedMat);
  stripe1.position.set(-0.24, 1.25, 0);
  const stripe2 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.56, 0.095), chevronRedMat);
  stripe2.position.set(0.2, 1.25, 0);

  const rail = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.24, 0.09), guardrailSteelMat);
  rail.position.set(0, 0.58, 0.05);

  g.add(post, board, stripe1, stripe2, rail);
  chevronPostProto = bakeAndMergeGroup(g);
  return chevronPostProto.clone(true);
}

function getArsaOverheadGate(isExitToMontee: boolean): THREE.Group {
  if (!isExitToMontee && arsaGateProto) return arsaGateProto.clone(true);
  if (isExitToMontee && monteeGateProto) return monteeGateProto.clone(true);

  const g = new THREE.Group();
  [-8.6, 8.6].forEach((gx) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 6.4, 8), gantryDarkMat);
    leg.position.set(gx, 3.2, 0);
    leg.castShadow = true;
    g.add(leg);
  });

  const beam = new THREE.Mesh(new THREE.BoxGeometry(17.6, 0.34, 0.38), gantryDarkMat);
  beam.position.set(0, 6.35, 0);
  beam.castShadow = true;
  g.add(beam);

  let signMat: THREE.MeshStandardMaterial;
  if (isExitToMontee) {
    if (!arsaMonteeSignMat) {
      const tex = textureLibrary.getSignTexture(
        '↖  MONTEE KHAROUBA  •  VIADUC',
        '#0369a1',
        '#ffffff'
      );
      arsaMonteeSignMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.32 });
    }
    signMat = arsaMonteeSignMat;
  } else {
    if (!arsaEntrySignMat) {
      const tex = textureLibrary.getSignTexture(
        'EL ARSA  •  العرصة  •  MOSTAGANEM',
        '#0f5132',
        '#fef08a'
      );
      arsaEntrySignMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.32 });
    }
    signMat = arsaEntrySignMat;
  }

  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(10.8, 1.5, 0.24), signMat);
  signBoard.position.set(0, 6.55, 0.14);
  signBoard.castShadow = true;
  g.add(signBoard);

  const baked = bakeAndMergeGroup(g);
  if (isExitToMontee) {
    monteeGateProto = baked;
  } else {
    arsaGateProto = baked;
  }
  return baked.clone(true);
}

function getMarketStallProto(): THREE.Group {
  if (marketStallProto) return marketStallProto.clone(true);

  const g = new THREE.Group();
  const counter = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.92, 4.2), arsaPaverMat);
  counter.position.set(0, 0.46, 0);
  counter.castShadow = true;
  counter.receiveShadow = true;
  g.add(counter);

  [-1.9, 1.9].forEach((pz) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.7, 6), gantryDarkMat);
    pole.position.set(-0.65, 1.35, pz);
    g.add(pole);
  });

  const awning = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.12, 4.5), awningGreenMat);
  awning.position.set(-0.15, 2.55, 0);
  awning.rotation.z = 0.24;
  awning.castShadow = true;
  g.add(awning);

  const crateA = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.38, 0.95), awningGoldMat);
  crateA.position.set(-0.2, 1.1, -0.8);
  const crateB = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.38, 0.95), awningRedMat);
  crateB.position.set(-0.2, 1.1, 0.8);
  g.add(crateA, crateB);

  marketStallProto = bakeAndMergeGroup(g);
  return marketStallProto.clone(true);
}

export function buildArsaScenery(container: THREE.Group, segIndex: number) {
  const localSeg = getZoneLocalSeg('arsa', segIndex);
  const segCenterZ = -segIndex * SEGMENT_LENGTH;

  // Ground urban aprons (offset outward around curved entry/exit segments to avoid overlap with road bend)
  if (localSeg === 1 || localSeg === 2) {
    const gL = new THREE.Mesh(sideGroundGeo, arsaGroundMat);
    gL.position.set(-34.8, -0.08, 0);
    gL.receiveShadow = true;
    const gR = new THREE.Mesh(sideGroundGeo, arsaGroundMat);
    gR.position.set(34.8, -0.08, 0);
    gR.receiveShadow = true;
    container.add(gL, gR);

    [-9.2, 9.2].forEach((tx) => {
      const strip = new THREE.Mesh(marketTrimGeo, arsaPaverMat);
      strip.position.set(tx, 0.04, 0);
      strip.receiveShadow = true;
      container.add(strip);
    });
  } else {
    // Curved corner segments (localSeg 0 entry virage from Salamandre, localSeg 3 exit toward Montée)
    const outerGround = new THREE.Mesh(sideGroundGeo, arsaGroundMat);
    outerGround.position.set(localSeg === 0 ? -36.0 : 36.0, -0.08, 0);
    outerGround.receiveShadow = true;
    container.add(outerGround);
  }

  // 1. 90° Right Virage Guide Chevrons & Portal Sign (localSeg === 0, right out of Salamandre Port!)
  if (localSeg === 0) {
    // Line outer (-X) shoulder along the 90° turn from entry (bz = +28) through exit (bz = +2)
    for (let bz = 28; bz >= 2; bz -= 5.2) {
      const chevron = getChevronPostProto();
      placeInSegmentFrame(chevron, segCenterZ, -5.65, 0.08, bz, -Math.PI * 0.42);
      container.add(chevron);
    }

    // Welcoming "EL ARSA • العرصة" gantry straddling the avenue straightaway
    const entryGate = getArsaOverheadGate(false);
    placeInSegmentFrame(entryGate, segCenterZ, 0, 0, -10.5);
    container.add(entryGate);
  }

  // 2. Exit Viaduct Approach Chevrons & Sign (localSeg === 3, curving left toward Montée Kharouba)
  if (localSeg === 3) {
    const monteeGate = getArsaOverheadGate(true);
    placeInSegmentFrame(monteeGate, segCenterZ, 0, 0, 10.5);
    container.add(monteeGate);

    for (let bz = 2; bz >= -20; bz -= 5.4) {
      const chevron = getChevronPostProto();
      placeInSegmentFrame(chevron, segCenterZ, 5.65, 0.08, bz, Math.PI * 0.42);
      container.add(chevron);
    }
  }

  // 3. Arsa Mediterranean Moorish Urban Facades & Artisan Market Shops
  const stepZ = SEGMENT_LENGTH / 3;
  const signsL = ['Souk El Arsa', 'Café El Moustakbal', 'Artisanat Mosta'];
  const signsR = ['Marché El Arsa', 'Pâtisserie Zina', 'Bazar El Bahia'];
  const palette: ('ochre' | 'butter' | 'cream' | 'sand')[] = ['ochre', 'cream', 'butter', 'sand'];

  for (let i = 0; i < 3; i++) {
    const zPos = -SEGMENT_LENGTH / 2 + stepZ * (i + 0.5);

    // On curved entry (localSeg 0) keep back-half clear of corner; on curved exit (localSeg 3) keep front clear
    const skipLeft =
      (localSeg === 0 && zPos > 2) ||
      (localSeg === 3 && zPos < -2);
    const skipRight =
      (localSeg === 0 && zPos > -4) ||
      (localSeg === 3 && zPos < -2);

    if (!skipLeft) {
      const bL = createMostaBuilding({
        width: 12.0,
        depth: 8.2,
        height: 11.2 + ((segIndex + i) % 3) * 2.2,
        style: i % 2 === 0 ? 'french' : 'coastal',
        wallColor: palette[(segIndex + i) % palette.length],
        signLabel: i === 1 ? signsL[Math.abs(segIndex) % signsL.length] : undefined,
      });
      bL.rotation.y = Math.PI / 2;
      bL.position.set(-13.4, 0, zPos);
      container.add(bL);
    }

    if (!skipRight) {
      const bR = createMostaBuilding({
        width: 12.0,
        depth: 8.2,
        height: 11.8 + ((segIndex + i + 1) % 3) * 2.1,
        style: i % 2 === 1 ? 'french' : 'kharouba',
        wallColor: palette[(segIndex + i + 2) % palette.length],
        signLabel: i === 1 ? signsR[Math.abs(segIndex) % signsR.length] : undefined,
      });
      bR.rotation.y = -Math.PI / 2;
      bR.position.set(13.4, 0, zPos);
      container.add(bR);
    }
  }

  // Bustling roadside market stalls & single overhead line of Algerian street flags on straight segments
  if (localSeg === 1 || localSeg === 2) {
    [-11.5, 11.5].forEach((sz, idx) => {
      const stallR = getMarketStallProto();
      stallR.position.set(7.4, 0.14, sz);
      container.add(stallR);

      if (idx === 0) {
        const stallL = getMarketStallProto();
        stallL.rotation.y = Math.PI;
        stallL.position.set(-7.4, 0.14, -sz);
        container.add(stallL);
      }
    });

    const flagSpan = createAlgerianStreetFlagGarland(18.6, localSeg === 1 ? 0 : 1);
    flagSpan.position.set(0, 8.75, 0);
    container.add(flagSpan);
  }

  // Curb palms, Ficus boulevard trees & streetlights placed accurately along curve
  [-15.5, -5.0, 5.5, 16.0].forEach((tz, idx) => {
    const treeL = idx % 2 === 0 ? createPalmTree(8.6) : createBoulevardTree();
    placeInSegmentFrame(treeL, segCenterZ, -6.35, 0.14, tz);
    container.add(treeL);

    const treeR = idx % 2 === 1 ? createPalmTree(8.8) : createBoulevardTree();
    placeInSegmentFrame(treeR, segCenterZ, 6.35, 0.14, tz, Math.PI);
    container.add(treeR);
  });

  [-11.0, 11.0].forEach((lz) => {
    const lampL = createCoastalStreetlight(false);
    placeInSegmentFrame(lampL, segCenterZ, -5.15, 0.14, lz);
    const lampR = createCoastalStreetlight(true);
    placeInSegmentFrame(lampR, segCenterZ, 5.15, 0.14, lz);
    container.add(lampL, lampR);
  });
}

export function disposeArsaCache() {
  const disposeGroup = (g: THREE.Group | null) => {
    if (!g) return;
    g.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).geometry.dispose();
      }
    });
  };
  disposeGroup(arsaGateProto);
  arsaGateProto = null;
  disposeGroup(monteeGateProto);
  monteeGateProto = null;
  disposeGroup(chevronPostProto);
  chevronPostProto = null;
  disposeGroup(marketStallProto);
  marketStallProto = null;

  if (arsaEntrySignMat) {
    arsaEntrySignMat.dispose();
    arsaEntrySignMat = null;
  }
  if (arsaMonteeSignMat) {
    arsaMonteeSignMat.dispose();
    arsaMonteeSignMat = null;
  }
}
