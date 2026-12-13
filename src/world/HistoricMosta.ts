import * as THREE from 'three';
import { SEGMENT_LENGTH } from '../game/GameState';
import {
  bakeAndMergeGroup,
  createBoulevardTree,
  createMostaBuilding,
} from './BuildingGenerator';
import { createAlgerianStreetFlagGarland } from './AlgerianStreetFlags';
import { createEverestAcademyBuilding } from './EverestAcademyLandmark';
import { textureLibrary } from './ProceduralTextures';

const fortStoneMat = new THREE.MeshStandardMaterial({ color: 0xdecbb0, roughness: 0.9 });
const whiteTowerMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
const greenFlagMat = new THREE.MeshStandardMaterial({
  color: 0x15803d,
  roughness: 0.7,
  side: THREE.DoubleSide,
});

let clockMat: THREE.MeshStandardMaterial | null = null;
let cityHallProto: THREE.Group | null = null;
let bordjFortProto: THREE.Group | null = null;
const cityGroundMat = new THREE.MeshStandardMaterial({ color: 0x9c968b, roughness: 0.94 });
const cityGroundGeo = new THREE.BoxGeometry(58, 0.25, SEGMENT_LENGTH + 0.5);

/**
 * Inspired stylized recreation of Mostaganem's iconic White City Hall Clock Tower
 */
function createCityHallLandmark(): THREE.Group {
  if (cityHallProto) return cityHallProto.clone(true);

  const hall = new THREE.Group();

  // Wide grand stone steps
  for (let s = 0; s < 4; s++) {
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(11 - s * 0.6, 0.35, 14 - s * 0.6),
      fortStoneMat
    );
    step.position.set(0, 0.17 + s * 0.35, 0);
    step.receiveShadow = true;
    hall.add(step);
  }

  // Main civic wing
  const baseWing = new THREE.Mesh(new THREE.BoxGeometry(8.5, 8.5, 12.5), whiteTowerMat);
  baseWing.position.set(1.5, 5.4, 0);
  baseWing.castShadow = true;
  hall.add(baseWing);

  // Tall signature clock tower shaft
  const tower = new THREE.Mesh(new THREE.BoxGeometry(4.4, 18.5, 4.4), whiteTowerMat);
  tower.position.set(0.6, 10.6, 0);
  tower.castShadow = true;
  hall.add(tower);

  // 4 corner rooftop pinnacles
  [
    [-1.7, -1.7],
    [1.7, -1.7],
    [-1.7, 1.7],
    [1.7, 1.7],
  ].forEach(([px, pz]) => {
    const pin = new THREE.Mesh(new THREE.BoxGeometry(0.65, 2.2, 0.65), whiteTowerMat);
    pin.position.set(0.6 + px, 20.6, pz);
    hall.add(pin);
  });

  // Clock face
  if (!clockMat) {
    clockMat = new THREE.MeshStandardMaterial({
      map: textureLibrary.getClockFaceTexture(),
      roughness: 0.3,
    });
  }
  const clockFace = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), clockMat);
  clockFace.position.set(-1.62, 17.5, 0);
  clockFace.rotation.y = -Math.PI / 2;
  hall.add(clockFace);

  // Algerian flag mast
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.5, 6), fortStoneMat);
  mast.position.set(0.6, 22.0, 0);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.2), greenFlagMat);
  flag.position.set(0.6, 23.4, 1.0);
  flag.rotation.y = Math.PI / 2;
  hall.add(mast, flag);

  cityHallProto = bakeAndMergeGroup(hall);
  return cityHallProto.clone(true);
}

/**
 * Inspired stylized Bordj Ettork (Turkish Fort) ramparts & Tobana ridge silhouette
 */
function createBordjEttorkRidge(): THREE.Group {
  if (bordjFortProto) return bordjFortProto.clone(true);

  const fort = new THREE.Group();
  const wall = new THREE.Mesh(new THREE.BoxGeometry(8, 7.5, 22), fortStoneMat);
  wall.position.y = 3.75;
  wall.castShadow = true;
  fort.add(wall);

  // Crenellations along top edge
  for (let z = -9; z <= 9; z += 3) {
    const merlon = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.3, 1.6), fortStoneMat);
    merlon.position.set(3.4, 8.1, z);
    fort.add(merlon);
  }

  // Bastion watchtower
  const bastion = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 11.5, 8), fortStoneMat);
  bastion.position.set(1.5, 5.75, -5);
  bastion.castShadow = true;
  fort.add(bastion);

  // Distant Tobana Minaret beside the fort
  const minaret = new THREE.Mesh(new THREE.BoxGeometry(2.4, 15.5, 2.4), whiteTowerMat);
  minaret.position.set(-1.5, 7.75, 7);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.15, 10, 8), whiteTowerMat);
  dome.position.set(-1.5, 16.0, 7);
  fort.add(minaret, dome);

  bordjFortProto = bakeAndMergeGroup(fort);
  return bordjFortProto.clone(true);
}

export function buildHistoricScenery(container: THREE.Group, segIndex: number) {
  const urbanApron = new THREE.Mesh(cityGroundGeo, cityGroundMat);
  urbanApron.position.set(-37.8, -0.1, 0);
  urbanApron.receiveShadow = true;
  container.add(urbanApron);

  const wallPalette: ('butter' | 'cream' | 'sand' | 'white')[] = [
    'butter',
    'cream',
    'butter',
    'sand',
  ];
  const signs = ['Café El Bahdja', 'Librairie Tidjdit', 'Pâtisserie Mosta', 'Artisanat Tobana'];

  const hasEverestLeft = ((segIndex % 6) + 6) % 6 === 0;

  // Classic Mostaganem French colonial Haussmann facades on both sides
  const stepZ = SEGMENT_LENGTH / 3;
  for (let i = 0; i < 3; i++) {
    const zPos = -SEGMENT_LENGTH / 2 + stepZ * (i + 0.5);
    const seed = Math.abs(segIndex * 7 + i * 3);

    // Left building (unless City Hall/Fort or opening Everest Academy takes slot)
    if (!(segIndex % 4 === 1 && i === 1) && !(hasEverestLeft && i === 0)) {
      const hL = 13.6 + (seed % 3) * 1.4;
      const bL = createMostaBuilding({
        width: 11.8,
        depth: 7.5,
        height: hL,
        style: 'french',
        wallColor: wallPalette[seed % wallPalette.length],
        signLabel: i === 0 ? signs[seed % signs.length] : undefined,
      });
      bL.rotation.y = Math.PI / 2;
      bL.position.set(-10.8, 0, zPos);
      container.add(bL);
    }

    // Right building (unless City Hall landmark sits here)
    if (!(segIndex % 4 === 2 && i === 1)) {
      const hR = 13.8 + ((seed + 2) % 3) * 1.5;
      const bR = createMostaBuilding({
        width: 11.8,
        depth: 7.5,
        height: hR,
        style: 'french',
        wallColor: wallPalette[(seed + 1) % wallPalette.length],
        signLabel: i === 2 ? signs[(seed + 1) % signs.length] : undefined,
      });
      bR.rotation.y = -Math.PI / 2;
      bR.position.set(10.8, 0, zPos);
      container.add(bR);
    }
  }

  // Iconic Landmarks placed periodically
  if (segIndex % 4 === 1) {
    const fort = createBordjEttorkRidge();
    fort.position.set(-14.5, 0, 0);
    container.add(fort);
  }
  if (segIndex % 4 === 2) {
    const hall = createCityHallLandmark();
    hall.position.set(14.0, 0, 0);
    container.add(hall);
  }
  if (hasEverestLeft) {
    const everest = createEverestAcademyBuilding();
    everest.rotation.y = Math.PI / 2;
    everest.position.set(-12.5, 0, -stepZ);
    container.add(everest);
  }

  // Continuous Mostaganem avenue colonnade of box-trimmed Ficus trees
  const treeZPositions = [-18.3, -11.0, -3.7, 3.7, 11.0, 18.3];
  treeZPositions.forEach((tz) => {
    if (!(hasEverestLeft && tz < 0)) {
      const treeL = createBoulevardTree();
      treeL.position.set(-5.85, 0, tz);
      container.add(treeL);
    }

    const treeR = createBoulevardTree();
    treeR.position.set(5.85, 0, tz);
    treeR.rotation.y = Math.PI;
    container.add(treeR);
  });

  // Hanging single-line Algerian street flags strung between building facades
  const variant = ((Math.abs(segIndex) % 3) as 0 | 1 | 2);
  if (!hasEverestLeft) {
    const garlandBack = createAlgerianStreetFlagGarland(14.8, variant);
    garlandBack.position.set(0, 8.65, -14.6);
    container.add(garlandBack);
  }
  if (segIndex % 2 === 1) {
    const garlandFront = createAlgerianStreetFlagGarland(14.8, ((variant + 1) % 3) as 0 | 1 | 2);
    garlandFront.position.set(0, 8.65, 14.6);
    container.add(garlandFront);
  }
}
