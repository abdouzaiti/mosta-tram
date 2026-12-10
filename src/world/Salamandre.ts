import * as THREE from 'three';
import { SEGMENT_LENGTH } from '../game/GameState';
import {
  bakeAndMergeGroup,
  createCoastalStreetlight,
  createMostaBuilding,
  createPalmTree,
} from './BuildingGenerator';
import { createSalamandreMuralBuilding } from './SalamandreLandmark';

// Shared animated Mediterranean ocean shader material (extended MeshPhysicalMaterial)
const seaUniforms = { uTime: { value: 0 } };

export function updateWaterTime(elapsed: number) {
  seaUniforms.uTime.value = elapsed;
}

export function createMediterraneanWaterMaterial(isSunset: boolean): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    color: isSunset ? 0x0e4d73 : 0x075985,
    roughness: 0.09,
    metalness: 0.25,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    envMapIntensity: 2.1,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = seaUniforms.uTime;
    shader.vertexShader = `
      uniform float uTime;
      varying vec3 vWaterWorld;
      ${shader.vertexShader}
    `.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      float w1 = sin(position.x * 0.22 + uTime * 1.9) * cos(position.y * 0.18 + uTime * 1.4) * 0.14;
      float w2 = sin((position.x + position.y) * 0.45 - uTime * 2.6) * 0.06;
      transformed.z += w1 + w2;
      vWaterWorld = position;
      `
    );

    shader.fragmentShader = `
      uniform float uTime;
      varying vec3 vWaterWorld;
      ${shader.fragmentShader}
    `.replace(
      '#include <normal_fragment_maps>',
      `
      #include <normal_fragment_maps>
      float rx = cos(vWaterWorld.x * 0.8 + uTime * 2.5) * 0.09 + cos(vWaterWorld.x * 2.1 - uTime * 3.1) * 0.04;
      float ry = sin(vWaterWorld.y * 0.7 + uTime * 2.1) * 0.09 + sin(vWaterWorld.y * 1.9 + uTime * 2.9) * 0.04;
      normal = normalize(normal + vec3(rx, 0.0, ry));
      `
    );
  };
  return mat;
}

const seaMat = createMediterraneanWaterMaterial(false);
const foamMat = new THREE.MeshStandardMaterial({
  color: 0xe0f2fe,
  roughness: 0.55,
  transparent: true,
  opacity: 0.55,
});

const seawallMat = new THREE.MeshStandardMaterial({ color: 0xdadce0, roughness: 0.82 });
const railMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.8 });
const dockWoodMat = new THREE.MeshStandardMaterial({ color: 0x7c5838, roughness: 0.88 });
const boatWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35 });
const boatBlueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 });
const jettyRockMat = new THREE.MeshStandardMaterial({ color: 0x6b6358, roughness: 0.96 });

let promenadeProto: THREE.Group | null = null;
let boatProto: THREE.Group | null = null;
const seaPlaneGeo = new THREE.PlaneGeometry(180, SEGMENT_LENGTH + 2, 24, 12);
const foamGeo = new THREE.PlaneGeometry(2.4, SEGMENT_LENGTH);
const pierGeo = new THREE.BoxGeometry(12, 0.45, 3.4);
const rocksGeo = new THREE.DodecahedronGeometry(3.2, 1);

function getPromenadeProto(): THREE.Group {
  if (promenadeProto) return promenadeProto.clone(true);

  const g = new THREE.Group();
  const promenade = new THREE.Mesh(
    new THREE.BoxGeometry(6.5, 0.3, SEGMENT_LENGTH),
    seawallMat
  );
  promenade.position.set(-8.0, 0.1, 0);
  promenade.receiveShadow = true;
  g.add(promenade);

  const topRail = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.1, SEGMENT_LENGTH),
    railMat
  );
  topRail.position.set(-11.1, 1.15, 0);
  g.add(topRail);

  for (let z = -SEGMENT_LENGTH / 2 + 2; z <= SEGMENT_LENGTH / 2 - 2; z += 4.2) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.95, 0.14), railMat);
    post.position.set(-11.1, 0.68, z);
    g.add(post);
  }

  promenadeProto = bakeAndMergeGroup(g);
  return promenadeProto.clone(true);
}

function createFishingBoat(): THREE.Group {
  if (boatProto) return boatProto.clone(true);

  const boat = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 6.2), boatWhiteMat);
  hull.position.y = 0.2;
  hull.castShadow = true;
  const trim = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.25, 6.25), boatBlueMat);
  trim.position.y = 0.55;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.2, 1.9), boatWhiteMat);
  cabin.position.set(0, 1.15, -0.6);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.4, 6), dockWoodMat);
  mast.position.set(0, 2.1, 0.8);
  boat.add(hull, trim, cabin, mast);

  boatProto = bakeAndMergeGroup(boat);
  return boatProto.clone(true);
}

export function buildSalamandreScenery(container: THREE.Group, segIndex: number) {
  container.add(getPromenadeProto());

  // Subdivided ocean plane so vertex waves & specular sun glints animate smoothly
  const seaPlane = new THREE.Mesh(seaPlaneGeo, seaMat);
  seaPlane.rotation.x = -Math.PI / 2;
  seaPlane.position.set(-101, -1.35, 0);
  container.add(seaPlane);

  const foam = new THREE.Mesh(foamGeo, foamMat);
  foam.rotation.x = -Math.PI / 2;
  foam.position.set(-12.3, -1.31, 0);
  container.add(foam);

  if (segIndex % 2 === 0) {
    const pier = new THREE.Mesh(pierGeo, dockWoodMat);
    pier.position.set(-17.5, -0.6, 0);
    container.add(pier);

    const boat1 = createFishingBoat();
    boat1.position.set(-19.5, -1.25, -7.5);
    boat1.rotation.y = 0.2;
    const boat2 = createFishingBoat();
    boat2.position.set(-22.5, -1.25, 8.2);
    boat2.rotation.y = -0.15;
    container.add(boat1, boat2);
  } else {
    const rocks = new THREE.Mesh(rocksGeo, jettyRockMat);
    rocks.scale.set(2.5, 0.6, 4.5);
    rocks.position.set(-34, -1.0, 0);
    container.add(rocks);
  }

  [-14, 0, 14].forEach((z, idx) => {
    const palm = createPalmTree(10.2 + (idx % 2) * 1.4);
    palm.position.set(-6.4, 0.2, z);
    container.add(palm);

    const lamp = createCoastalStreetlight(true);
    lamp.position.set(-9.8, 0.2, z + 5);
    container.add(lamp);
  });

  const hasLandmark = ((segIndex % 3) + 3) % 3 === 2;
  const stepZ = SEGMENT_LENGTH / 3;
  const signs = ['Glacier Salamandre', 'Port de Plaisance', 'Resto El Mourjane'];
  for (let i = 0; i < 3; i++) {
    if (hasLandmark && i > 0) continue;
    const zPos = -SEGMENT_LENGTH / 2 + stepZ * (i + 0.5);
    const colors: ('cream' | 'white' | 'sand')[] = ['white', 'cream', 'sand'];
    const bR = createMostaBuilding({
      width: 11.4,
      depth: 7.4,
      height: 8.5 + ((segIndex + i) % 3) * 2.8,
      style: 'coastal',
      wallColor: colors[(segIndex + i) % colors.length],
      signLabel: i === 1 ? signs[Math.abs(segIndex) % signs.length] : undefined,
    });
    bR.rotation.y = -Math.PI / 2;
    bR.position.set(10.8, 0, zPos);
    container.add(bR);
  }

  if (hasLandmark) {
    const muralBuilding = createSalamandreMuralBuilding();
    muralBuilding.position.set(12.3, 0, 3.0);
    container.add(muralBuilding);
  }

  const palmR = createPalmTree(8.6);
  palmR.position.set(6.2, 0, hasLandmark ? -11.5 : -9);
  container.add(palmR);
}
