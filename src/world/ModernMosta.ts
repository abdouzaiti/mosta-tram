import * as THREE from 'three';
import { SEGMENT_LENGTH } from '../game/GameState';
import {
  bakeAndMergeGroup,
  createBoulevardTree,
  createCoastalStreetlight,
  createMostaBuilding,
} from './BuildingGenerator';
import { createEverestAcademyBuilding } from './EverestAcademyLandmark';
import { terrainHeightAt } from './MostaWorld';
import { createSalamandreEntryPlaque } from './SalamandreLandmark';

const poleMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4, metalness: 0.7 });
const wireMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });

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

  const hasEverestLeft = ((segIndex % 3) + 3) % 3 === 1;
  // Last segment before Salamandre corniche (segIndex 11 -> 12, and subsequent loops)
  const isBeforeSalamandre = ((segIndex % 36) + 36) % 36 === 11;

  for (let i = 0; i < 3; i++) {
    const zPos = -SEGMENT_LENGTH / 2 + stepZ * (i + 0.5);
    const seed = Math.abs(segIndex * 5 + i * 11);
    const leftFrench = (segIndex + i) % 3 !== 2;
    const rightFrench = (segIndex + i) % 3 !== 0;

    if (!(hasEverestLeft && i === 1) && !(isBeforeSalamandre && i === 0)) {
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
  }

  if (hasEverestLeft) {
    const everest = createEverestAcademyBuilding();
    everest.rotation.y = Math.PI / 2;
    everest.position.set(-12.6, 0, 0);
    container.add(everest);
  }

  if (isBeforeSalamandre) {
    // Place the "صلامندر" landmark welcome plaque prominently on the left plaza right before the corniche
    const segCenterZ = -segIndex * SEGMENT_LENGTH;
    const plaqueDy = terrainHeightAt(segCenterZ - 18.0) - terrainHeightAt(segCenterZ);
    const plaque = createSalamandreEntryPlaque();
    plaque.position.set(-7.1, plaqueDy + 0.16, -18.0);
    plaque.rotation.y = 0.28;
    container.add(plaque);
  }

  container.add(getCatenarySystem());

  // Continuous avenue rows of box-trimmed Ficus trees & curb streetlights
  const treeZPositions = [-18.3, -11.0, -3.7, 3.7, 11.0, 18.3];
  treeZPositions.forEach((tz) => {
    const skipForEverest = hasEverestLeft && Math.abs(tz) < 5;
    const skipForPlaque = isBeforeSalamandre && tz < -9;
    if (!skipForEverest && !skipForPlaque) {
      const treeL = createBoulevardTree();
      treeL.position.set(-6.3, 0, tz);
      container.add(treeL);
    }

    const treeR = createBoulevardTree();
    treeR.position.set(6.3, 0, tz);
    treeR.rotation.y = Math.PI;
    container.add(treeR);
  });

  if (!hasEverestLeft) {
    const lampL = createCoastalStreetlight(false);
    lampL.position.set(-5.05, 0, 0);
    container.add(lampL);
  }

  const lampR = createCoastalStreetlight(true);
  lampR.position.set(5.05, 0, 0);
  container.add(lampR);
}
