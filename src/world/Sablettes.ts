import * as THREE from 'three';
import { SEGMENT_LENGTH } from '../game/GameState';
import { createMostaBuilding, createPalmTree } from './BuildingGenerator';
import { textureLibrary } from './ProceduralTextures';
import { createMediterraneanWaterMaterial } from './Salamandre';

const sunsetSeaMat = createMediterraneanWaterMaterial(true);

const duneScrubMat = new THREE.MeshStandardMaterial({ color: 0x4d6b3b, roughness: 0.92 });
const umbrellaRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.72 });
const umbrellaBlueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.72 });
const poleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45, metalness: 0.4 });

function createUmbrella(blue: boolean): THREE.Group {
  const umb = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 8), poleMat);
  pole.position.y = 1.2;
  const canopy = new THREE.Mesh(
    new THREE.ConeGeometry(1.5, 0.65, 10),
    blue ? umbrellaBlueMat : umbrellaRedMat
  );
  canopy.position.y = 2.3;
  umb.add(pole, canopy);
  return umb;
}

export function buildSablettesScenery(container: THREE.Group, segIndex: number) {
  const sandPbr = textureLibrary.getSandPBR();
  const sandMat = new THREE.MeshStandardMaterial({
    map: sandPbr.map,
    normalMap: sandPbr.normalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: sandPbr.roughnessMap,
    roughness: 0.94,
  });

  const beach = new THREE.Mesh(new THREE.BoxGeometry(28, 0.5, SEGMENT_LENGTH), sandMat);
  beach.position.set(-18.7, -0.45, 0);
  beach.rotation.z = 0.04;
  beach.receiveShadow = true;
  container.add(beach);

  for (let i = 0; i < 3; i++) {
    const dz = -14 + i * 14;
    const dune = new THREE.Mesh(new THREE.SphereGeometry(3.2, 10, 8), sandMat);
    dune.scale.set(1.6, 0.35, 2.2);
    dune.position.set(-10.5 - (i % 2) * 3.5, -0.2, dz);
    container.add(dune);

    const scrub = new THREE.Mesh(new THREE.IcosahedronGeometry(0.85, 1), duneScrubMat);
    scrub.position.set(-9.5, 0.1, dz + 3);
    container.add(scrub);

    const umb = createUmbrella((segIndex + i) % 2 === 0);
    umb.position.set(-20 - i * 2.4, -0.75, dz - 2);
    container.add(umb);
  }

  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(165, SEGMENT_LENGTH + 2, 20, 12),
    sunsetSeaMat
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(-115, -1.25, 0);
  container.add(sea);

  const stepZ = SEGMENT_LENGTH / 2;
  for (let i = 0; i < 2; i++) {
    const zPos = -SEGMENT_LENGTH / 2 + stepZ * (i + 0.5);
    const villa = createMostaBuilding({
      width: 14.5,
      depth: 8.2,
      height: 6.8 + ((segIndex + i) % 2) * 2.8,
      style: 'coastal',
      wallColor: i % 2 === 0 ? 'white' : 'sand',
      signLabel: i === 0 ? 'Plage Les Sablettes' : undefined,
    });
    villa.rotation.y = -Math.PI / 2;
    villa.position.set(11.6, 0, zPos);
    container.add(villa);
  }

  [-12, 12].forEach((z) => {
    const palm = createPalmTree(9.0);
    palm.position.set(6.5, 0, z);
    container.add(palm);
  });
}
