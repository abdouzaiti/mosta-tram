import * as THREE from 'three';
import { SEGMENT_LENGTH } from '../game/GameState';
import {
  createBoulevardTree,
  createCoastalStreetlight,
  createMostaBuilding,
  createPalmTree,
} from './BuildingGenerator';
import { createEverestAcademyBuilding } from './EverestAcademyLandmark';
import {
  createForestPineTree,
  createKharoubaForestWallSegment,
  createKharoubaPortaille,
} from './KharoubaPortaille';
import { buildViaductDeckAndPiers } from './Montee';

const cityPlazaMat = new THREE.MeshStandardMaterial({ color: 0xc8c3ba, roughness: 0.88 });
const forestFloorMat = new THREE.MeshStandardMaterial({ color: 0x2d4a26, roughness: 0.96 });
const mossMoundMat = new THREE.MeshStandardMaterial({ color: 0x3b5e31, roughness: 0.95 });
const shrubMat = new THREE.MeshStandardMaterial({ color: 0x295426, roughness: 0.88 });

const cityPlazaGeo = new THREE.BoxGeometry(26, 0.14, SEGMENT_LENGTH);
const forecourtStripGeo = new THREE.BoxGeometry(3.8, 0.14, SEGMENT_LENGTH);
const forestFloorGeo = new THREE.BoxGeometry(78, 0.16, SEGMENT_LENGTH);
const moundGeo = new THREE.SphereGeometry(5.5, 10, 7);
const shrubGeo = new THREE.IcosahedronGeometry(0.95, 1);

export function buildKharoubaScenery(container: THREE.Group, segIndex: number) {
  const localSeg = ((segIndex % 6) + 6) % 6;

  // Final 2 segments descend smoothly from the +10.5m plateau back to sea level
  if (localSeg >= 4) {
    buildViaductDeckAndPiers(container, segIndex, {
      isApproach: localSeg === 5,
      withLowerValley: localSeg === 4,
    });
    return;
  }

  // === RIGHT SIDE (+X): LA VILLE (Kharouba City Quarter) ===
  const cityPlaza = new THREE.Mesh(cityPlazaGeo, cityPlazaMat);
  cityPlaza.position.set(21.5, 0.02, 0);
  cityPlaza.receiveShadow = true;
  container.add(cityPlaza);

  const hasEverestRight = localSeg === 1;
  const stepZ = SEGMENT_LENGTH / 3;
  const signs = ['Campus Kharouba', 'Résidence El Bahdja', 'Café du Parc', 'Bibliothèque'];
  for (let i = 0; i < 3; i++) {
    const zPos = -SEGMENT_LENGTH / 2 + stepZ * (i + 0.5);
    const useFrench = (segIndex + i) % 2 === 0;
    if (!(hasEverestRight && i === 1)) {
      const bR = createMostaBuilding({
        width: 12.2,
        depth: 8.2,
        height: 13.0 + ((segIndex + i) % 3) * 2.2,
        style: useFrench ? 'french' : 'kharouba',
        wallColor: useFrench ? ((i % 2 === 0) ? 'butter' : 'cream') : 'white',
        signLabel: i === 1 ? signs[Math.abs(segIndex) % signs.length] : undefined,
      });
      bR.rotation.y = -Math.PI / 2;
      bR.position.set(13.2, 0, zPos);
      container.add(bR);
    }

    // Second background skyline tier on the city side for urban depth
    if (i !== 1) {
      const bgCity = createMostaBuilding({
        width: 14.5,
        depth: 9.0,
        height: 18.0 + ((segIndex + i) % 2) * 3.5,
        style: 'kharouba',
        wallColor: i === 0 ? 'sand' : 'white',
      });
      bgCity.rotation.y = -Math.PI / 2;
      bgCity.position.set(26.5, 0, zPos);
      container.add(bgCity);
    }
  }

  if (hasEverestRight) {
    const everest = createEverestAcademyBuilding();
    everest.rotation.y = -Math.PI / 2;
    everest.position.set(14.2, 0, 0);
    container.add(everest);
  }

  // Urban avenue Ficus trees & streetlights lining the right (city) sidewalk
  [-18.3, -11.0, -3.7, 3.7, 11.0, 18.3].forEach((tz) => {
    if (hasEverestRight && Math.abs(tz) < 5) return;
    const ficusR = createBoulevardTree();
    ficusR.position.set(6.45, 0, tz);
    ficusR.rotation.y = Math.PI;
    container.add(ficusR);
  });

  if (!hasEverestRight) {
    const lampR = createCoastalStreetlight(true);
    lampR.position.set(5.15, 0, 0);
    container.add(lampR);
  }

  // === LEFT SIDE (-X): KHAROUBA PINE FOREST + MONUMENTAL STONE PORTAILLE ===
  const forestFloor = new THREE.Mesh(forestFloorGeo, forestFloorMat);
  forestFloor.position.set(-47.8, -0.04, 0);
  forestFloor.receiveShadow = true;
  container.add(forestFloor);

  // Gentle mossy hills deep inside the forest
  [-15, 13].forEach((mz, idx) => {
    const mound = new THREE.Mesh(moundGeo, mossMoundMat);
    mound.scale.set(2.4, 0.38, 2.2);
    mound.position.set(-34 - idx * 7, -0.4, mz);
    container.add(mound);
  });

  const hasPortaille = localSeg === 0 || localSeg === 2;
  if (hasPortaille) {
    const portaille = createKharoubaPortaille();
    portaille.rotation.y = Math.PI / 2;
    portaille.position.set(-12.6, 0, 0);
    container.add(portaille);
  } else {
    // Stone walkway strip seamlessly joining sidewalk to the continuous park wall
    const strip = new THREE.Mesh(forecourtStripGeo, cityPlazaMat);
    strip.position.set(-10.65, 0.04, 0);
    strip.receiveShadow = true;
    container.add(strip);

    const parkWall = createKharoubaForestWallSegment();
    parkWall.rotation.y = Math.PI / 2;
    parkWall.position.set(-12.45, 0, 0);
    container.add(parkWall);
  }

  const lampL = createCoastalStreetlight(false);
  lampL.position.set(-5.35, 0, -14);
  const palmL = createPalmTree(8.6);
  palmL.position.set(-6.4, 0, 15.5);
  container.add(lampL, palmL);

  // Dense Mediterranean Aleppo Pine forest behind the wall/portaille
  const pineRows: [number, number, number][] = [
    [-17.2, -16.5, 0],
    [-16.8, -8.5, 1],
    [-16.8, 8.5, 2],
    [-17.4, 16.5, 0],
    [-25.5, -18.0, 2],
    [-24.8, -9.2, 0],
    [-25.2, 9.5, 1],
    [-25.8, 18.2, 2],
    [-34.5, -14.0, 1],
    [-33.8, -4.5, 2],
    [-35.0, 6.2, 0],
    [-34.2, 16.0, 1],
    [-44.5, -17.0, 0],
    [-43.5, -6.0, 1],
    [-44.0, 5.5, 2],
    [-45.0, 15.0, 0],
  ];

  pineRows.forEach(([px, pz, variant], idx) => {
    // Keep central walk-through trail clear directly behind the Portaille horseshoe arch
    if (hasPortaille && Math.abs(pz) < 5.0 && px > -36) return;
    const pine = createForestPineTree(variant + segIndex);
    pine.position.set(px, 0, pz);
    pine.rotation.y = ((segIndex * 3 + idx) % 6) * 0.95;
    container.add(pine);

    if (idx % 2 === 0) {
      const shrub = new THREE.Mesh(shrubGeo, shrubMat);
      shrub.scale.set(1.25, 0.72, 1.15);
      shrub.position.set(px + 2.1, 0.32, pz + 1.4);
      container.add(shrub);
    }
  });
}
