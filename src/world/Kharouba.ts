import * as THREE from 'three';
import { SEGMENT_LENGTH } from '../game/GameState';
import {
  createCoastalStreetlight,
  createMostaBuilding,
  createPalmTree,
} from './BuildingGenerator';

const lawnMat = new THREE.MeshStandardMaterial({ color: 0x4d7c47, roughness: 0.9 });
const lawnGeo = new THREE.BoxGeometry(5.5, 0.14, SEGMENT_LENGTH);

export function buildKharoubaScenery(container: THREE.Group, segIndex: number) {
  // Spacious university & contemporary residential avenues
  [-12.5, 12.5].forEach((lx) => {
    const lawn = new THREE.Mesh(lawnGeo, lawnMat);
    lawn.position.set(lx, 0.02, 0);
    lawn.receiveShadow = true;
    container.add(lawn);
  });

  const stepZ = SEGMENT_LENGTH / 2;
  const signs = ['Campus Kharouba', 'Résidence El Bahdja', 'Bibliothèque'];

  for (let i = 0; i < 2; i++) {
    const zPos = -SEGMENT_LENGTH / 2 + stepZ * (i + 0.5);
    const bL = createMostaBuilding({
      width: 15.5,
      depth: 8.5,
      height: 11.5 + ((segIndex + i) % 3) * 3.0,
      style: 'kharouba',
      wallColor: i % 2 === 0 ? 'white' : 'sand',
      signLabel: i === 0 ? signs[Math.abs(segIndex) % signs.length] : undefined,
    });
    bL.rotation.y = Math.PI / 2;
    bL.position.set(-14.2, 0, zPos);
    container.add(bL);

    const bR = createMostaBuilding({
      width: 15.5,
      depth: 8.5,
      height: 12.0 + ((segIndex + i + 1) % 3) * 2.8,
      style: 'kharouba',
      wallColor: i % 2 === 0 ? 'cream' : 'white',
    });
    bR.rotation.y = -Math.PI / 2;
    bR.position.set(14.2, 0, zPos);
    container.add(bR);
  }

  [-14, 0, 14].forEach((z) => {
    const pL = createPalmTree(9.2);
    pL.position.set(-7.6, 0, z);
    const pR = createPalmTree(9.2);
    pR.position.set(7.6, 0, z);
    container.add(pL, pR);
  });

  const lampL = createCoastalStreetlight(false);
  lampL.position.set(-5.8, 0, 0);
  const lampR = createCoastalStreetlight(true);
  lampR.position.set(5.8, 0, 0);
  container.add(lampL, lampR);
}
