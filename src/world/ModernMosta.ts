import * as THREE from 'three';
import { SEGMENT_LENGTH } from '../game/GameState';
import {
  bakeAndMergeGroup,
  createCoastalStreetlight,
  createMostaBuilding,
  createPalmTree,
} from './BuildingGenerator';

const poleMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4, metalness: 0.7 });
const wireMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });

let catenaryProto: THREE.Group | null = null;

function getCatenarySystem(): THREE.Group {
  if (catenaryProto) return catenaryProto.clone(true);

  const g = new THREE.Group();
  [-11, 11].forEach((pz) => {
    const poleL = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 6.8, 8), poleMat);
    poleL.position.set(-5.6, 3.4, pz);
    const poleR = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 6.8, 8), poleMat);
    poleR.position.set(5.6, 3.4, pz);
    const crossCable = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 11.4, 5), wireMat);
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

  for (let i = 0; i < 3; i++) {
    const zPos = -SEGMENT_LENGTH / 2 + stepZ * (i + 0.5);
    const seed = Math.abs(segIndex * 5 + i * 11);

    const bL = createMostaBuilding({
      width: 11.8,
      depth: 8.0,
      height: 12.5 + (seed % 3) * 3.2,
      style: 'modern',
      wallColor: seed % 2 === 0 ? 'white' : 'cream',
      signLabel: i === 1 ? signs[seed % signs.length] : undefined,
    });
    bL.rotation.y = Math.PI / 2;
    bL.position.set(-11.4, 0, zPos);
    container.add(bL);

    const bR = createMostaBuilding({
      width: 11.8,
      depth: 8.0,
      height: 12.0 + ((seed + 1) % 3) * 3.4,
      style: 'modern',
      wallColor: seed % 2 === 0 ? 'cream' : 'white',
      signLabel: i === 0 ? signs[(seed + 1) % signs.length] : undefined,
    });
    bR.rotation.y = -Math.PI / 2;
    bR.position.set(11.4, 0, zPos);
    container.add(bR);
  }

  container.add(getCatenarySystem());

  // Palm trees & modern lights
  const palmL = createPalmTree(8.5);
  palmL.position.set(-6.4, 0, 0);
  const palmR = createPalmTree(8.5);
  palmR.position.set(6.4, 0, 0);
  const lampL = createCoastalStreetlight(false);
  lampL.position.set(-5.4, 0, 18);
  const lampR = createCoastalStreetlight(true);
  lampR.position.set(5.4, 0, -18);
  container.add(palmL, palmR, lampL, lampR);
}
