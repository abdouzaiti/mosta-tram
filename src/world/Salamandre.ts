import * as THREE from 'three';
import { SEGMENT_LENGTH } from '../game/GameState';
import {
  bakeAndMergeGroup,
  createMostaBuilding,
  createPalmTree,
} from './BuildingGenerator';
import { terrainHeightAt, terrainSlopeAt } from './MostaWorld';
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

const SEG_BAYS = 4;
const BAY_LEN = SEGMENT_LENGTH / SEG_BAYS; // 11.0m modular corniche bays

// --- Procedural Canvas Textures for authentic Salamandre paving & curb ---
let redWhiteCurbTex: THREE.CanvasTexture | null = null;
let darkSlateTileTex: THREE.CanvasTexture | null = null;
let beigeWalkTex: THREE.CanvasTexture | null = null;
let loveSignTex: THREE.CanvasTexture | null = null;

function ensureSalamandreTextures() {
  if (!redWhiteCurbTex) {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    const blocks = 4;
    const bh = c.height / blocks;
    for (let i = 0; i < blocks; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#c81e1e' : '#f1f5f9';
      ctx.fillRect(0, i * bh, c.width, bh);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
      ctx.fillRect(0, i * bh, c.width, 3);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 3);
    tex.anisotropy = 4;
    redWhiteCurbTex = tex;
    redWhiteCurbMat.map = tex;
    redWhiteCurbMat.needsUpdate = true;
  }

  if (!darkSlateTileTex) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#3f4752';
    ctx.fillRect(0, 0, 256, 256);

    const shades = ['#38404a', '#434b56', '#3d4550', '#48515d'];
    for (let r = 0; r < 4; r++) {
      for (let col = 0; col < 4; col++) {
        ctx.fillStyle = shades[(r * 3 + col) % shades.length];
        ctx.fillRect(col * 64 + 2, r * 64 + 2, 60, 60);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 4);
    tex.anisotropy = 4;
    darkSlateTileTex = tex;
    darkSlateMat.map = tex;
    darkSlateMat.needsUpdate = true;
  }

  if (!beigeWalkTex) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#d6c6ac';
    ctx.fillRect(0, 0, 256, 256);

    const shades = ['#d8c9b0', '#cfbe9f', '#decfb6', '#d2c2a6'];
    for (let r = 0; r < 4; r++) {
      for (let col = 0; col < 4; col++) {
        ctx.fillStyle = shades[(r + col * 2) % shades.length];
        ctx.fillRect(col * 64 + 2, r * 64 + 2, 60, 60);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 5);
    tex.anisotropy = 4;
    beigeWalkTex = tex;
    beigeWalkMat.map = tex;
    beigeWalkMat.needsUpdate = true;
  }

  if (!loveSignTex) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 192;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#15803d';
    ctx.fillRect(0, 0, 512, 192);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(0, 0, 512, 18);
    ctx.fillRect(0, 174, 512, 18);

    ctx.textAlign = 'center';
    ctx.font = '900 44px "Inter", Arial, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('I', 110, 82);
    ctx.fillStyle = '#ef4444';
    ctx.fillText('♥', 150, 82);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('SALAMANDRE', 315, 82);

    ctx.fillStyle = '#fde047';
    ctx.font = '800 38px "Inter", Arial, sans-serif';
    ctx.fillText('MOSTAGANEM', 256, 142);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    loveSignTex = tex;
    kioskSignMat.map = tex;
    kioskSignMat.needsUpdate = true;
  }
}

// --- Shared Materials ---
const seaMat = createMediterraneanWaterMaterial(false);
const foamMat = new THREE.MeshStandardMaterial({
  color: 0xf0f9ff,
  roughness: 0.52,
  transparent: true,
  opacity: 0.62,
});

const redWhiteCurbMat = new THREE.MeshStandardMaterial({ roughness: 0.72 });
const creamStoneMat = new THREE.MeshStandardMaterial({ color: 0xe3ddd2, roughness: 0.82 });
const darkSlateMat = new THREE.MeshStandardMaterial({ roughness: 0.78 });
const beigeWalkMat = new THREE.MeshStandardMaterial({ roughness: 0.84 });
const seafoamTopMat = new THREE.MeshStandardMaterial({ color: 0x99cfc2, roughness: 0.74 });
const seafoamWallMat = new THREE.MeshStandardMaterial({ color: 0x76b2a4, roughness: 0.82 });
const seawallBaseMat = new THREE.MeshStandardMaterial({ color: 0xc5bfb6, roughness: 0.88 });
const railPostMat = new THREE.MeshStandardMaterial({
  color: 0xb0b8c2,
  roughness: 0.55,
  metalness: 0.35,
});
const railTubeMat = new THREE.MeshStandardMaterial({
  color: 0xd1d8e0,
  roughness: 0.25,
  metalness: 0.82,
});
const darkGrateMat = new THREE.MeshStandardMaterial({ color: 0x262b33, roughness: 0.82 });
const benchBlueMat = new THREE.MeshStandardMaterial({ color: 0x243b5e, roughness: 0.65 });
const lampPlinthMat = new THREE.MeshStandardMaterial({ color: 0x2b313a, roughness: 0.86 });
const silverPoleMat = new THREE.MeshStandardMaterial({
  color: 0xb6c0cc,
  roughness: 0.28,
  metalness: 0.82,
});
const lampGlowMat = new THREE.MeshStandardMaterial({
  color: 0xfffbeb,
  emissive: 0xfef3c7,
  emissiveIntensity: 2.3,
});
const redArmorRockMat = new THREE.MeshStandardMaterial({ color: 0xa15c41, roughness: 0.94 });
const warmArmorRockMat = new THREE.MeshStandardMaterial({ color: 0xb87654, roughness: 0.92 });
const wetBasaltRockMat = new THREE.MeshStandardMaterial({ color: 0x383635, roughness: 0.68 });
const pierDeckMat = new THREE.MeshStandardMaterial({ color: 0xdcd4c6, roughness: 0.82 });
const pierRailMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.38, metalness: 0.45 });
const jettyDarkMat = new THREE.MeshStandardMaterial({ color: 0x272a30, roughness: 0.92 });
const boatWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35 });
const boatBlueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 });
const dockWoodMat = new THREE.MeshStandardMaterial({ color: 0x7c5838, roughness: 0.88 });
const kioskWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });
const kioskRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.6 });
const kioskSignMat = new THREE.MeshStandardMaterial({ roughness: 0.45 });

const buntingColors = [0xef4444, 0xfacc15, 0x22c55e, 0x38bdf8, 0xf97316].map(
  (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, side: THREE.DoubleSide })
);
const cordMat = new THREE.MeshBasicMaterial({ color: 0x334155 });

// --- Cached Prototypes ---
let bayProtoPlain: THREE.Group | null = null;
let bayProtoStairs: THREE.Group | null = null;
let vLampProto: THREE.Group | null = null;
let singleLampProto: THREE.Group | null = null;
let pierProto: THREE.Group | null = null;
let boatProto: THREE.Group | null = null;
let kioskProto: THREE.Group | null = null;
let buntingProto: THREE.Group | null = null;

let seaPlaneGeo: THREE.PlaneGeometry | null = null;
let foamGeo: THREE.PlaneGeometry | null = null;
let outerFoamGeo: THREE.PlaneGeometry | null = null;
let breakwaterGeo: THREE.BoxGeometry | null = null;

function getSeaPlaneGeo(): THREE.PlaneGeometry {
  if (!seaPlaneGeo) {
    seaPlaneGeo = new THREE.PlaneGeometry(195, SEGMENT_LENGTH + 2, 26, 12);
  }
  return seaPlaneGeo;
}
function getFoamGeo(): THREE.PlaneGeometry {
  if (!foamGeo) {
    foamGeo = new THREE.PlaneGeometry(2.6, SEGMENT_LENGTH + 0.5);
  }
  return foamGeo;
}
function getOuterFoamGeo(): THREE.PlaneGeometry {
  if (!outerFoamGeo) {
    outerFoamGeo = new THREE.PlaneGeometry(1.7, SEGMENT_LENGTH + 0.5);
  }
  return outerFoamGeo;
}
function getBreakwaterGeo(): THREE.BoxGeometry {
  if (!breakwaterGeo) {
    breakwaterGeo = new THREE.BoxGeometry(10, 2.2, SEGMENT_LENGTH + 18);
  }
  return breakwaterGeo;
}

/**
 * Builds one 11m modular Salamandre Corniche bay matching the reference photos:
 * - Red-and-white curb along the road (-4.86)
 * - Upper promenade with dark-slate tiled bays framed by cream travertine stone (-5.0..-14.2)
 * - Sculpted seafoam-aqua curved seating ledge & optional steps (-14.2..-15.4)
 * - Lower beige stone walkway (-15.1..-19.2)
 * - Iconic sculpted grey C-curved stanchions + 3 silver horizontal seawall rails (-19.05)
 * - Sloped reddish-ochre & dark wet basalt riprap armor boulders (-19.6..-24.6)
 */
function getCornicheBayProto(withStairs: boolean): THREE.Group {
  ensureSalamandreTextures();
  if (withStairs && bayProtoStairs) return bayProtoStairs.clone(true);
  if (!withStairs && bayProtoPlain) return bayProtoPlain.clone(true);

  const g = new THREE.Group();
  const len = BAY_LEN + 0.14; // slight joint overlap across curved coastal hills

  // 1. Red & white painted road curb cap covering standard left curb (-4.86)
  const rwCurb = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.15, len), redWhiteCurbMat);
  rwCurb.position.set(-4.86, 0.125, 0);
  rwCurb.receiveShadow = true;
  g.add(rwCurb);

  // 2. Upper Promenade Band (-5.02 .. -14.25, top y = +0.16)
  // Cream stone border strips framing a central dark-slate tiled bay (exact aerial pattern)
  const roadEdgeCream = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.26, len), creamStoneMat);
  roadEdgeCream.position.set(-5.8, 0.03, 0);
  roadEdgeCream.receiveShadow = true;
  g.add(roadEdgeCream);

  const seaEdgeCream = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.26, len), creamStoneMat);
  seaEdgeCream.position.set(-13.72, 0.03, 0);
  seaEdgeCream.receiveShadow = true;
  g.add(seaEdgeCream);

  [-BAY_LEN / 2 + 0.58, BAY_LEN / 2 - 0.58].forEach((bz) => {
    const crossCream = new THREE.Mesh(new THREE.BoxGeometry(6.75, 0.26, 1.24), creamStoneMat);
    crossCream.position.set(-9.85, 0.03, bz);
    crossCream.receiveShadow = true;
    g.add(crossCream);
  });

  const slateBay = new THREE.Mesh(
    new THREE.BoxGeometry(6.75, 0.26, BAY_LEN - 2.2),
    darkSlateMat
  );
  slateBay.position.set(-9.85, 0.032, 0);
  slateBay.receiveShadow = true;
  g.add(slateBay);

  // Dark square palm tree-grate collar centered in each dark slate bay
  const treeGrate = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.06, 1.22), darkGrateMat);
  treeGrate.position.set(-9.85, 0.17, 0);
  g.add(treeGrate);

  // 3. Sculpted Seafoam-Aqua Curved Amphitheater Retaining Ledge (-14.1 .. -15.3)
  // Gently sweeps along Z like the curved concrete seating bench in photo 4
  const ledgeSlices = 4;
  const sliceLen = len / ledgeSlices;
  for (let s = 0; s < ledgeSlices; s++) {
    const sz = -len / 2 + sliceLen * (s + 0.5);
    const waveShift = Math.sin((s / ledgeSlices) * Math.PI) * 0.42;
    const isStairGap = withStairs && (s === 1 || s === 2);

    if (isStairGap) {
      // 3 crisp descending steps from upper promenade (+0.16) to lower walkway (-0.24)
      for (let st = 0; st < 3; st++) {
        const stepMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.42, 0.45 - st * 0.13, sliceLen + 0.04),
          creamStoneMat
        );
        stepMesh.position.set(-14.32 - st * 0.4, 0.06 - st * 0.13, sz);
        stepMesh.receiveShadow = true;
        g.add(stepMesh);
      }
    } else {
      const topSeat = new THREE.Mesh(
        new THREE.BoxGeometry(1.18, 0.14, sliceLen + 0.08),
        seafoamTopMat
      );
      topSeat.position.set(-14.62 - waveShift, 0.21, sz);
      topSeat.receiveShadow = true;
      topSeat.castShadow = true;

      const riser = new THREE.Mesh(
        new THREE.BoxGeometry(1.06, 0.56, sliceLen + 0.06),
        seafoamWallMat
      );
      riser.position.set(-14.6 - waveShift, -0.1, sz);
      riser.receiveShadow = true;
      g.add(topSeat, riser);
    }
  }

  // Dark slate/navy plaza seating bench on upper promenade (seen in photo 4)
  if (!withStairs) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.42, 2.2), benchBlueMat);
    bench.position.set(-13.0, 0.37, -3.2);
    bench.castShadow = true;
    g.add(bench);
  }

  // 4. Lower Sunlit Tan/Beige Stone Waterfront Walkway (-15.05 .. -19.25, top y = -0.24)
  const lowerWalk = new THREE.Mesh(new THREE.BoxGeometry(4.35, 0.32, len), beigeWalkMat);
  lowerWalk.position.set(-17.15, -0.4, 0);
  lowerWalk.receiveShadow = true;
  g.add(lowerWalk);

  // Pale concrete seawall retaining apron dropping down into the boulder armor (-19.25)
  const seawallDrop = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.55, len), seawallBaseMat);
  seawallDrop.position.set(-19.12, -0.95, 0);
  seawallDrop.receiveShadow = true;
  g.add(seawallDrop);

  // 5. Iconic Salamandre Sculpted Seawall Railing (-19.06):
  // Curved grey stanchion posts + 3 continuous horizontal brushed-silver tubular rails
  const railHeights = [0.06, 0.39, 0.72];
  railHeights.forEach((ry, idx) => {
    const radius = idx === 2 ? 0.046 : 0.032;
    const tube = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, len, 8),
      railTubeMat
    );
    tube.rotation.x = Math.PI / 2;
    tube.position.set(-19.06, ry, 0);
    g.add(tube);
  });

  const postCount = 8;
  const postSpacing = BAY_LEN / postCount;
  for (let p = 0; p < postCount; p++) {
    const pz = -BAY_LEN / 2 + postSpacing * (p + 0.5);
    // Base pedestal foot
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.14), railPostMat);
    foot.position.set(-19.06, -0.18, pz);
    // Lower vertical stem angled slightly inward
    const lowerStem = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.48, 0.09), railPostMat);
    lowerStem.position.set(-19.04, 0.08, pz);
    lowerStem.rotation.z = -0.1;
    // Upper C-curved neck & rounded top lobe holding the top rail
    const upperStem = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.46, 0.09), railPostMat);
    upperStem.position.set(-19.05, 0.52, pz);
    upperStem.rotation.z = 0.14;
    const lobeCap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.11, 8), railPostMat);
    lobeCap.rotation.x = Math.PI / 2;
    lobeCap.position.set(-19.07, 0.74, pz);
    g.add(foot, lowerStem, upperStem, lobeCap);
  }

  // 6. Sloped Red-Ochre & Dark Basalt Riprap Coastal Armor Boulders (-19.6 .. -24.5)
  for (let r = 0; r < 14; r++) {
    const rz = -BAY_LEN / 2 + ((r + 0.5) / 14) * BAY_LEN;
    const jitterX = ((r * 37) % 10) * 0.07;

    // Upper dry terracotta/reddish coastal boulders
    const upperRock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.75 + (r % 3) * 0.18, 0),
      r % 2 === 0 ? redArmorRockMat : warmArmorRockMat
    );
    upperRock.scale.set(1.25, 0.78, 1.35);
    upperRock.position.set(-20.3 - jitterX, -0.68 - (r % 2) * 0.16, rz);
    upperRock.rotation.set(r * 0.7, r * 1.1, r * 0.5);
    g.add(upperRock);

    // Lower wet basalt boulders right in the breaking surf
    const lowerRock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.82 + ((r + 1) % 3) * 0.18, 0),
      wetBasaltRockMat
    );
    lowerRock.scale.set(1.3, 0.68, 1.4);
    lowerRock.position.set(-22.5 - jitterX * 1.6, -1.24 - (r % 2) * 0.12, rz + 0.3);
    lowerRock.rotation.set(r * 1.3, r * 0.8, r * 0.9);
    g.add(lowerRock);
  }

  const baked = bakeAndMergeGroup(g);
  if (withStairs) {
    bayProtoStairs = baked;
  } else {
    bayProtoPlain = baked;
  }
  return baked.clone(true);
}

/**
 * Signature Salamandre Corniche twin-arm V-shaped modern silver streetlamp
 * on a square dark concrete plinth (seen in photos 2 & 4).
 */
function getCornicheVStreetlight(): THREE.Group {
  if (vLampProto) return vLampProto.clone(true);

  const g = new THREE.Group();
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.28, 0.68), lampPlinthMat);
  plinth.position.y = 0.14;
  plinth.castShadow = true;
  g.add(plinth);

  // Tall road-facing tilted mast (+X)
  const poleRoad = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, 7.2, 8), silverPoleMat);
  poleRoad.position.set(0.88, 3.65, 0);
  poleRoad.rotation.z = -0.24;
  poleRoad.castShadow = true;
  g.add(poleRoad);

  const armRoad = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.15, 6), silverPoleMat);
  armRoad.position.set(2.22, 7.08, 0);
  armRoad.rotation.z = Math.PI / 2;
  const headRoad = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.28), lampGlowMat);
  headRoad.position.set(2.68, 7.04, 0);
  g.add(armRoad, headRoad);

  // Shorter sea-facing tilted mast (-X) forming the iconic V silhouette
  const poleSea = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.1, 5.6, 8), silverPoleMat);
  poleSea.position.set(-0.74, 2.86, 0);
  poleSea.rotation.z = 0.26;
  poleSea.castShadow = true;
  g.add(poleSea);

  const armSea = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.048, 0.95, 6), silverPoleMat);
  armSea.position.set(-1.82, 5.52, 0);
  armSea.rotation.z = Math.PI / 2;
  const headSea = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.09, 0.26), lampGlowMat);
  headSea.position.set(-2.22, 5.48, 0);
  g.add(armSea, headSea);

  vLampProto = bakeAndMergeGroup(g);
  return vLampProto.clone(true);
}

/**
 * Matching single-arm leaned silver streetlamp for the city-side sidewalk (+X).
 */
function getCornicheSingleStreetlight(): THREE.Group {
  if (singleLampProto) return singleLampProto.clone(true);

  const g = new THREE.Group();
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.24, 0.55), lampPlinthMat);
  plinth.position.y = 0.12;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, 6.7, 8), silverPoleMat);
  pole.position.set(-0.68, 3.38, 0);
  pole.rotation.z = 0.2;
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.05, 6), silverPoleMat);
  arm.position.set(-1.78, 6.62, 0);
  arm.rotation.z = Math.PI / 2;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.09, 0.28), lampGlowMat);
  head.position.set(-2.22, 6.58, 0);
  g.add(plinth, pole, arm, head);

  singleLampProto = bakeAndMergeGroup(g);
  return singleLampProto.clone(true);
}

/**
 * Concrete coastal pedestrian pier extending out over the boulders & surf (photo 4).
 */
function getCoastalPierProto(): THREE.Group {
  if (pierProto) return pierProto.clone(true);

  const g = new THREE.Group();
  const deck = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.32, 3.6), pierDeckMat);
  deck.position.set(-25.8, -0.42, 0);
  deck.receiveShadow = true;
  deck.castShadow = true;
  g.add(deck);

  // Support pilings into the Mediterranean water
  [-23.5, -28.0, -31.8].forEach((px) => {
    [-1.4, 1.4].forEach((pz) => {
      const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 2.2, 8), seawallBaseMat);
      pile.position.set(px, -1.45, pz);
      g.add(pile);
    });
  });

  // White steel pier guardrails along both sides & sea end
  [-1.72, 1.72].forEach((rz) => {
    const topR = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 13.4, 6), pierRailMat);
    topR.rotation.z = Math.PI / 2;
    topR.position.set(-25.8, 0.56, rz);
    const midR = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 13.4, 6), pierRailMat);
    midR.rotation.z = Math.PI / 2;
    midR.position.set(-25.8, 0.16, rz);
    g.add(topR, midR);

    for (let px = -20.0; px >= -32.2; px -= 2.4) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.85, 6), pierRailMat);
      post.position.set(px, 0.16, rz);
      g.add(post);
    }
  });
  const endR = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 3.48, 6), pierRailMat);
  endR.rotation.x = Math.PI / 2;
  endR.position.set(-32.45, 0.56, 0);
  g.add(endR);

  pierProto = bakeAndMergeGroup(g);
  return pierProto.clone(true);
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

/**
 * Cheerful little seaside snack/souvenir kiosk near the seafront plaza ("I ♥ SALAMANDRE").
 */
function getSalamandreKiosk(): THREE.Group {
  ensureSalamandreTextures();
  if (kioskProto) return kioskProto.clone(true);

  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.5, 4.6), kioskWhiteMat);
  body.position.set(0, 1.25, 0);
  body.castShadow = true;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.26, 5.0), boatBlueMat);
  roof.position.set(0, 2.6, 0);
  const awning = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 4.4), kioskRedMat);
  awning.position.set(-2.0, 2.1, 0);
  awning.rotation.z = 0.25;
  const sign = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.05, 3.4), kioskSignMat);
  sign.position.set(-1.66, 1.35, 0);
  g.add(body, roof, awning, sign);

  kioskProto = bakeAndMergeGroup(g);
  return kioskProto.clone(true);
}

/**
 * Festive triangular street bunting stretched high over the corniche promenade (photo 3).
 */
function getFestivalBunting(): THREE.Group {
  if (buntingProto) return buntingProto.clone(true);

  const g = new THREE.Group();
  const span = 10.6;
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, span, 4), cordMat);
  cord.rotation.z = Math.PI / 2;
  cord.position.set(-9.4, 6.2, 0);
  g.add(cord);

  const flagGeo = new THREE.ConeGeometry(0.24, 0.42, 3);
  for (let i = 0; i < 11; i++) {
    const t = i / 10;
    const fx = -14.2 + t * 9.6;
    const sag = Math.sin(t * Math.PI) * 0.45;
    const flag = new THREE.Mesh(flagGeo, buntingColors[i % buntingColors.length]);
    flag.position.set(fx, 6.02 - sag, 0);
    flag.rotation.x = Math.PI;
    g.add(flag);
  }

  buntingProto = bakeAndMergeGroup(g);
  return buntingProto.clone(true);
}

export function buildSalamandreScenery(container: THREE.Group, segIndex: number) {
  ensureSalamandreTextures();
  const segCenterZ = -segIndex * SEGMENT_LENGTH;
  const segBaseY = terrainHeightAt(segCenterZ);
  const localSeg = ((segIndex % 6) + 6) % 6;

  // 1. Modular 2-tier Corniche Bays conforming cleanly to road hills
  for (let b = 0; b < SEG_BAYS; b++) {
    const bayZ = -SEGMENT_LENGTH / 2 + BAY_LEN * (b + 0.5);
    const worldZ = segCenterZ + bayZ;
    const dy = terrainHeightAt(worldZ) - segBaseY;
    const slope = terrainSlopeAt(worldZ);

    const withStairs = (localSeg + b) % 2 === 1 && b % 2 === 1;
    const bay = getCornicheBayProto(withStairs);
    bay.position.set(0, dy, bayZ);
    bay.rotation.x = slope;
    container.add(bay);

    // Tall straight Date Palm standing inside every dark-slate promenade bay
    const palmH = 10.4 + ((segIndex + b) % 2) * 1.1;
    const palm = createPalmTree(palmH);
    palm.position.set(-9.85, dy + 0.16, bayZ);
    container.add(palm);

    // Signature twin-arm V-shaped modern streetlamp seated between palm bays
    const lampZ = bayZ - BAY_LEN / 2;
    const lampWz = segCenterZ + lampZ;
    const lampDy = terrainHeightAt(lampWz) - segBaseY;
    const vLamp = getCornicheVStreetlight();
    vLamp.position.set(-13.85, lampDy + 0.16, lampZ);
    container.add(vLamp);
  }

  // 2. Animated Mediterranean ocean + breaking wave surf lines + pier / harbour breakwater
  const seaPlane = new THREE.Mesh(getSeaPlaneGeo(), seaMat);
  seaPlane.rotation.x = -Math.PI / 2;
  seaPlane.position.set(-118, -1.38, 0);
  container.add(seaPlane);

  const innerFoam = new THREE.Mesh(getFoamGeo(), foamMat);
  innerFoam.rotation.x = -Math.PI / 2;
  innerFoam.position.set(-24.6, -1.32, 0);
  container.add(innerFoam);

  const outerFoam = new THREE.Mesh(getOuterFoamGeo(), foamMat);
  outerFoam.rotation.x = -Math.PI / 2;
  outerFoam.position.set(-31.8, -1.33, 0);
  container.add(outerFoam);

  if (localSeg % 2 === 1) {
    const pier = getCoastalPierProto();
    pier.position.set(0, 0, 0);
    container.add(pier);

    const boat1 = createFishingBoat();
    boat1.position.set(-37.5, -1.25, -8.0);
    boat1.rotation.y = 0.22;
    const boat2 = createFishingBoat();
    boat2.position.set(-41.0, -1.25, 9.2);
    boat2.rotation.y = -0.18;
    container.add(boat1, boat2);
  }

  // Distant harbour breakwater wall silhouette visible out across the horizon (photo 3)
  if (localSeg === 1 || localSeg === 2 || localSeg === 4) {
    const breakwater = new THREE.Mesh(getBreakwaterGeo(), jettyDarkMat);
    breakwater.position.set(-84, -0.75, 0);
    container.add(breakwater);
  }

  // Festive overhead pennant bunting lines on alternating segments (photo 3)
  if (localSeg % 2 === 0) {
    [-11.0, 11.0].forEach((bz) => {
      const bunting = getFestivalBunting();
      bunting.position.set(0, 0, bz);
      container.add(bunting);
    });
  }

  // 3. Right-Side (+X) Salamandre Seafront Urban Architecture + Iconic Lighthouse Mural
  const hasLandmark = localSeg === 1 || localSeg === 4;
  const stepZ = SEGMENT_LENGTH / 3;
  const signs = ['Glacier Salamandre', 'Café La Brise', 'Resto El Mourjane'];

  for (let i = 0; i < 3; i++) {
    if (hasLandmark && i > 0) continue;
    const zPos = -SEGMENT_LENGTH / 2 + stepZ * (i + 0.5);
    const colors: ('ochre' | 'sand' | 'cream')[] = ['ochre', 'sand', 'cream'];
    const bR = createMostaBuilding({
      width: 11.6,
      depth: 7.6,
      height: 11.5 + ((segIndex + i) % 3) * 2.4,
      style: 'coastal',
      wallColor: colors[(segIndex + i) % colors.length],
      signLabel: i === 1 ? signs[Math.abs(segIndex) % signs.length] : undefined,
    });
    bR.rotation.y = -Math.PI / 2;
    bR.position.set(11.6, 0, zPos);
    container.add(bR);
  }

  if (hasLandmark) {
    const muralBuilding = createSalamandreMuralBuilding();
    muralBuilding.position.set(12.3, 0, 3.0);
    container.add(muralBuilding);

    const kiosk = getSalamandreKiosk();
    kiosk.position.set(7.4, 0.16, -15.5);
    container.add(kiosk);
  }

  // City-side curb lighting & palm accents
  [-11.0, 11.0].forEach((lz) => {
    const dyR = terrainHeightAt(segCenterZ + lz) - segBaseY;
    const sLamp = getCornicheSingleStreetlight();
    sLamp.position.set(5.15, dyR + 0.16, lz);
    container.add(sLamp);
  });

  const palmR = createPalmTree(9.2);
  palmR.position.set(6.5, 0.16, hasLandmark ? -5.5 : 0);
  container.add(palmR);
}

export function disposeSalamandreCache() {
  const disposeGroup = (grp: THREE.Group | null) => {
    if (!grp) return;
    grp.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).geometry.dispose();
      }
    });
  };

  disposeGroup(bayProtoPlain);
  bayProtoPlain = null;
  disposeGroup(bayProtoStairs);
  bayProtoStairs = null;
  disposeGroup(vLampProto);
  vLampProto = null;
  disposeGroup(singleLampProto);
  singleLampProto = null;
  disposeGroup(pierProto);
  pierProto = null;
  disposeGroup(boatProto);
  boatProto = null;
  disposeGroup(kioskProto);
  kioskProto = null;
  disposeGroup(buntingProto);
  buntingProto = null;

  if (seaPlaneGeo) {
    seaPlaneGeo.dispose();
    seaPlaneGeo = null;
  }
  if (foamGeo) {
    foamGeo.dispose();
    foamGeo = null;
  }
  if (outerFoamGeo) {
    outerFoamGeo.dispose();
    outerFoamGeo = null;
  }
  if (breakwaterGeo) {
    breakwaterGeo.dispose();
    breakwaterGeo = null;
  }

  if (redWhiteCurbTex) {
    redWhiteCurbTex.dispose();
    redWhiteCurbTex = null;
    redWhiteCurbMat.map = null;
  }
  if (darkSlateTileTex) {
    darkSlateTileTex.dispose();
    darkSlateTileTex = null;
    darkSlateMat.map = null;
  }
  if (beigeWalkTex) {
    beigeWalkTex.dispose();
    beigeWalkTex = null;
    beigeWalkMat.map = null;
  }
  if (loveSignTex) {
    loveSignTex.dispose();
    loveSignTex = null;
    kioskSignMat.map = null;
  }
}
