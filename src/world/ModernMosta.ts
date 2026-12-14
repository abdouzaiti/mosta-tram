import * as THREE from 'three';
import { SEGMENT_LENGTH } from '../game/GameState';
import {
  bakeAndMergeGroup,
  createBoulevardTree,
  createCoastalStreetlight,
  createMostaBuilding,
} from './BuildingGenerator';
import { createAlgerianStreetFlagGarland } from './AlgerianStreetFlags';
import { createEverestAcademyBuilding } from './EverestAcademyLandmark';
import { createJame3BadrMonument } from './Jame3BadrLandmark';
import { getZoneLocalSeg } from './MostaWorld';

const poleMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4, metalness: 0.7 });
const wireMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
const urbanGroundMat = new THREE.MeshStandardMaterial({ color: 0x9c968b, roughness: 0.94 });
const urbanGroundGeo = new THREE.BoxGeometry(58, 0.25, SEGMENT_LENGTH + 0.5);
const urbanHalfGroundGeo = new THREE.BoxGeometry(58, 0.25, SEGMENT_LENGTH / 2);
const plazaApproachMat = new THREE.MeshStandardMaterial({ color: 0xe3ddd2, roughness: 0.84 });
const plazaApproachGeo = new THREE.BoxGeometry(10.8, 3.8, SEGMENT_LENGTH / 2 + 0.4);

let catenaryProto: THREE.Group | null = null;

function getCatenarySystem(): THREE.Group {
  if (catenaryProto) return catenaryProto.clone(true);

  const g = new THREE.Group();
  [-14.65, 14.65].forEach((pz) => {
    const poleL = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 6.8, 8), poleMat);
    poleL.position.set(-5.05, 3.4, pz);
    const poleR = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 6.8, 8), poleMat);
    poleR.position.set(5.05, 3.4, pz);
    const crossCable = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 10.3, 5), wireMat);
    crossCable.rotation.z = Math.PI / 2;
    crossCable.position.set(0, 6.1, pz);
    g.add(poleL, poleR, crossCable);
  });

  const tramWire = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, SEGMENT_LENGTH, 4),
    wireMat
  );
  tramWire.rotation.x = Math.PI / 2;
  tramWire.position.set(0, 6.0, 0);
  g.add(tramWire);

  catenaryProto = bakeAndMergeGroup(g);
  return catenaryProto.clone(true);
}

export function buildModernScenery(container: THREE.Group, segIndex: number) {
  const stepZ = SEGMENT_LENGTH / 3;
  const signs = ['Café Mosta', 'Salon Moderne', 'Superette', 'Pharmacie Centrale'];

  const localSeg = getZoneLocalSeg('modern', segIndex);
  const hasEverestLeft = ((segIndex % 3) + 3) % 3 === 1 && localSeg !== 2;
  const hasJame3BadrRight = localSeg === 2;
  // Last segment before Les Sablettes beachfront rond-point
  const isCoastApproach = localSeg === 5;

  if (!isCoastApproach) {
    const urbanApron = new THREE.Mesh(urbanGroundGeo, urbanGroundMat);
    urbanApron.position.set(-37.8, -0.1, 0);
    urbanApron.receiveShadow = true;
    container.add(urbanApron);
    if (hasJame3BadrRight) {
      const rightApron = new THREE.Mesh(urbanGroundGeo, urbanGroundMat);
      rightApron.position.set(44.5, -0.1, 0);
      rightApron.receiveShadow = true;
      container.add(rightApron);
    }
  } else {
    // Keep urban backing on first half (+Z) before opening onto the Sablettes roundabout & sea
    const halfApron = new THREE.Mesh(urbanHalfGroundGeo, urbanGroundMat);
    halfApron.position.set(-37.8, -0.1, SEGMENT_LENGTH / 4);
    halfApron.receiveShadow = true;
    const entranceTerrace = new THREE.Mesh(plazaApproachGeo, plazaApproachMat);
    entranceTerrace.position.set(-14.1, -1.75, -SEGMENT_LENGTH / 4);
    entranceTerrace.receiveShadow = true;
    container.add(halfApron, entranceTerrace);
  }

  for (let i = 0; i < 3; i++) {
    const zPos = -SEGMENT_LENGTH / 2 + stepZ * (i + 0.5);
    const seed = Math.abs(segIndex * 5 + i * 11);
    const leftFrench = (segIndex + i) % 3 !== 2;
    const rightFrench = (segIndex + i) % 3 !== 0;

    if (!(hasEverestLeft && i === 1) && !(isCoastApproach && i === 0)) {
      const bL = createMostaBuilding({
        width: 11.8,
        depth: 8.0,
        height: 13.5 + (seed % 3) * 1.6,
        style: leftFrench ? 'french' : 'modern',
        wallColor: leftFrench ? (seed % 2 === 0 ? 'butter' : 'cream') : 'white',
        signLabel: i === 1 ? signs[seed % signs.length] : undefined,
      });
      bL.rotation.y = Math.PI / 2;
      bL.position.set(-11.4, 0, zPos);
      container.add(bL);
    }

    if (!hasJame3BadrRight) {
      const bR = createMostaBuilding({
        width: 11.8,
        depth: 8.0,
        height: 13.5 + ((seed + 1) % 3) * 1.6,
        style: rightFrench ? 'french' : 'modern',
        wallColor: rightFrench ? (seed % 2 === 0 ? 'cream' : 'butter') : 'white',
        signLabel: i === 0 ? signs[(seed + 1) % signs.length] : undefined,
      });
      bR.rotation.y = -Math.PI / 2;
      bR.position.set(11.4, 0, zPos);
      container.add(bR);
    } else {
      // Classic Centre-Ville Haussmann skyline rising behind Jame3 Badr's marble esplanade
      const bgFrench = createMostaBuilding({
        width: 13.6,
        depth: 8.4,
        height: 16.5 + (i % 2) * 2.2,
        style: 'french',
        wallColor: i % 2 === 0 ? 'cream' : 'butter',
      });
      bgFrench.rotation.y = -Math.PI / 2;
      bgFrench.position.set(43.2, 0, zPos);
      container.add(bgFrench);
    }
  }

  if (hasEverestLeft) {
    const everest = createEverestAcademyBuilding();
    everest.rotation.y = Math.PI / 2;
    everest.position.set(-12.6, 0, 0);
    container.add(everest);
  }

  if (hasJame3BadrRight) {
    const jame3Badr = createJame3BadrMonument();
    container.add(jame3Badr);
  }

  container.add(getCatenarySystem());

  // Continuous avenue rows of box-trimmed Ficus trees & curb streetlights
  const treeZPositions = [-18.3, -11.0, -3.7, 3.7, 11.0, 18.3];
  treeZPositions.forEach((tz) => {
    const skipForEverest = hasEverestLeft && Math.abs(tz) < 5;
    const skipForCoast = isCoastApproach && tz < -9;
    if (!skipForEverest && !skipForCoast) {
      const treeL = createBoulevardTree();
      treeL.position.set(-6.3, 0, tz);
      container.add(treeL);
    }

    if (!hasJame3BadrRight) {
      const treeR = createBoulevardTree();
      treeR.position.set(6.3, 0, tz);
      treeR.rotation.y = Math.PI;
      container.add(treeR);
    }
  });

  if (!hasEverestLeft) {
    const lampL = createCoastalStreetlight(false);
    lampL.position.set(-5.05, 0, 0);
    container.add(lampL);
  }

  if (!hasJame3BadrRight) {
    const lampR = createCoastalStreetlight(true);
    lampR.position.set(5.05, 0, 0);
    container.add(lampR);
  }

  // Hanging single-line Algerian street flags strung between upper Centre Ville facades (cleanly above 6.1m catenary)
  const flagVariant = ((Math.abs(segIndex) % 3) as 0 | 1 | 2);
  if (!isCoastApproach) {
    const garlandNorth = createAlgerianStreetFlagGarland(15.4, flagVariant);
    garlandNorth.position.set(0, 8.85, -14.65);
    container.add(garlandNorth);
  }
  if (segIndex % 2 === 0 || isCoastApproach) {
    const garlandSouth = createAlgerianStreetFlagGarland(15.4, ((flagVariant + 1) % 3) as 0 | 1 | 2);
    garlandSouth.position.set(0, 8.85, 14.65);
    container.add(garlandSouth);
  }
}
