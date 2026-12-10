import * as THREE from 'three';
import { SEGMENT_LENGTH } from '../game/GameState';
import { bakeAndMergeGroup, createMostaBuilding, createPalmTree } from './BuildingGenerator';
import { SEA_LEVEL, terrainHeightAt, terrainSlopeAt } from './MostaWorld';
import { textureLibrary } from './ProceduralTextures';
import {
  createSablettesArcadePavilion,
  createSablettesRondPoint,
} from './SablettesLandmarks';
import { createSalamandreEntryPlaque, createSalamandreMuralBuilding } from './SalamandreLandmark';

const duneScrubMat = new THREE.MeshStandardMaterial({ color: 0x5c7238, roughness: 0.94 });
const woodFenceMat = new THREE.MeshStandardMaterial({ color: 0x8b6b49, roughness: 0.92 });
const umbrellaRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.72 });
const umbrellaBlueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.72 });
const poleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45, metalness: 0.4 });
const wetSandMat = new THREE.MeshStandardMaterial({
  color: 0xb69567,
  roughness: 0.32,
  metalness: 0.08,
});

// Sablettes promenade materials (matching the 4 reference photos)
const checkeredPromMat = new THREE.MeshStandardMaterial({ roughness: 0.8 });
const seawallConcreteMat = new THREE.MeshStandardMaterial({ color: 0xd6d3cb, roughness: 0.86 });
const benchWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.75 });
const benchTeakWoodMat = new THREE.MeshStandardMaterial({ color: 0x7a4b2a, roughness: 0.62 });
const benchLedMat = new THREE.MeshStandardMaterial({
  color: 0xfffbeb,
  emissive: 0xfde68a,
  emissiveIntensity: 2.5,
});
const grassCircleMat = new THREE.MeshStandardMaterial({ color: 0x2e6d34, roughness: 0.92 });
const railBluePostMat = new THREE.MeshStandardMaterial({
  color: 0x38749e,
  roughness: 0.42,
  metalness: 0.52,
});
const railSilverTubeMat = new THREE.MeshStandardMaterial({
  color: 0xd1d8e0,
  roughness: 0.28,
  metalness: 0.8,
});
const stairBlueBorderMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.68 });
const silverLampPoleMat = new THREE.MeshStandardMaterial({
  color: 0xbac4d0,
  roughness: 0.28,
  metalness: 0.82,
});
const lampHeadGlowMat = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  emissive: 0xfef9c3,
  emissiveIntensity: 2.4,
});
const lampBaseWhiteMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.78 });

let checkeredTileTex: THREE.CanvasTexture | null = null;
let sandMatCached: THREE.MeshStandardMaterial | null = null;

const umbrellaProtos = new Map<boolean, THREE.Group>();
let beachBayPlain: THREE.Group | null = null;
let beachBayStairs: THREE.Group | null = null;
let yLampProto: THREE.Group | null = null;
let ledBenchProto: THREE.Group | null = null;

const duneGeo = new THREE.SphereGeometry(3.0, 10, 8);
const scrubGeo = new THREE.IcosahedronGeometry(0.8, 1);

const BEACH_BAYS = 4;
const BEACH_BAY_LEN = SEGMENT_LENGTH / BEACH_BAYS; // 11.0m modular bays

/**
 * Exact height of the golden beach slope relative to the road/sidewalk (x = -13.6 .. -44.0),
 * aligned with MediterraneanOcean's Sablettes sandTopY so translucent waves kiss the sand cleanly.
 */
function sandLocalYAtX(x: number): number {
  const t = THREE.MathUtils.clamp((-13.6 - x) / 30.4, 0, 1);
  return -0.75 - t * 3.05;
}

function ensureCheckeredPromenadeTexture() {
  if (checkeredTileTex) return;
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  // Staggered warm cream-sandstone & dark charcoal-slate geometric paver blocks (seen in all 4 photos)
  const cols = 8;
  const rows = 8;
  const cw = size / cols;
  const ch = size / rows;
  ctx.fillStyle = '#c8beae';
  ctx.fillRect(0, 0, size, size);

  const darkPattern = new Set([
    '0,1', '0,5',
    '1,2', '1,3', '1,6',
    '2,0', '2,4',
    '3,1', '3,2', '3,6', '3,7',
    '4,3', '4,5',
    '5,0', '5,4', '5,5',
    '6,2', '6,6',
    '7,1', '7,4', '7,7',
  ]);
  const lightShades = ['#ddd3c2', '#e4dccd', '#d7ccba', '#dfd5c5'];

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const isDark = darkPattern.has(`${r},${col}`);
      ctx.fillStyle = isDark
        ? (r + col) % 2 === 0
          ? '#2c333c'
          : '#38404b'
        : lightShades[(r * 3 + col) % lightShades.length];
      ctx.fillRect(col * cw + 2, r * ch + 2, cw - 4, ch - 4);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = 4;
  checkeredTileTex = tex;
  checkeredPromMat.map = tex;
  checkeredPromMat.needsUpdate = true;
}

function getSandMaterial(): THREE.MeshStandardMaterial {
  if (sandMatCached) return sandMatCached;
  const sandPbr = textureLibrary.getSandPBR();
  sandMatCached = new THREE.MeshStandardMaterial({
    map: sandPbr.map,
    normalMap: sandPbr.normalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: sandPbr.roughnessMap,
    roughness: 0.94,
  });
  return sandMatCached;
}

/**
 * Builds one 11m modular Sablettes bay:
 * - Checkered cream & dark-slate tiled promenade (-5.02 .. -13.6, y = +0.16)
 * - Seawall retaining wall & sky-blue/silver 3-rail balustrade (-13.5) OR descending beach stairs
 * - Wide gentle golden sand beach (-13.6 .. -44.0) sloping smoothly under the sea
 * - Wet darkened swash strip & wooden beach fence along dune margin
 */
function getBeachBayProto(withStairs: boolean, cutoutForRoundabout = false): THREE.Group {
  ensureCheckeredPromenadeTexture();
  if (!cutoutForRoundabout) {
    if (withStairs && beachBayStairs) return beachBayStairs.clone(true);
    if (!withStairs && beachBayPlain) return beachBayPlain.clone(true);
  }

  const g = new THREE.Group();
  const sandMat = getSandMaterial();
  const len = BEACH_BAY_LEN;

  // 1. Checkered Cream & Charcoal Geometric Promenade Deck (-5.02 .. -13.60, top y = +0.16)
  // On roundabout bays (b = 1, 2 of localSeg === 0), recess inner edge to -7.45 so extruded plaza apron fits flush
  const promInnerX = cutoutForRoundabout ? -7.45 : -5.02;
  const promOuterX = -13.6;
  const promWidth = promInnerX - promOuterX;
  const promCenterX = (promInnerX + promOuterX) * 0.5;
  const promDeck = new THREE.Mesh(
    new THREE.BoxGeometry(promWidth, 0.28, len),
    checkeredPromMat
  );
  promDeck.position.set(promCenterX, 0.02, 0);
  promDeck.receiveShadow = true;
  g.add(promDeck);

  // Concrete seawall retaining wall dropping cleanly from promenade (+0.16) to sand level (-0.95)
  const wallDrop = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.35, len), seawallConcreteMat);
  wallDrop.position.set(-13.42, -0.5, 0);
  wallDrop.receiveShadow = true;
  g.add(wallDrop);

  // 2. Seawall 3-rail balustrade (-13.45) OR descending stone-and-blue beach staircase
  if (withStairs) {
    [-4.1, 4.1].forEach((rz) => {
      [0.45, 0.78, 1.08].forEach((ry) => {
        const rail = new THREE.Mesh(
          new THREE.CylinderGeometry(0.032, 0.032, 2.8, 6),
          railSilverTubeMat
        );
        rail.rotation.x = Math.PI / 2;
        rail.position.set(-13.45, ry, rz);
        g.add(rail);
      });
    });

    for (let st = 0; st < 6; st++) {
      const stepY = 0.08 - st * 0.15;
      const stepX = -13.65 - st * 0.54;
      const tread = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.24, 4.6),
        seawallConcreteMat
      );
      tread.position.set(stepX, stepY, 0);
      tread.receiveShadow = true;
      g.add(tread);
    }
    [-2.42, 2.42].forEach((bz) => {
      const blueCheek = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.45, 0.28), stairBlueBorderMat);
      blueCheek.position.set(-15.05, -0.18, bz);
      blueCheek.rotation.z = 0.26;
      g.add(blueCheek);
    });
  } else {
    [0.45, 0.78, 1.08].forEach((ry, idx) => {
      const r = idx === 2 ? 0.044 : 0.03;
      const rail = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r, len, 6),
        railSilverTubeMat
      );
      rail.rotation.x = Math.PI / 2;
      rail.position.set(-13.45, ry, 0);
      g.add(rail);
    });

    const posts = 6;
    const spacing = BEACH_BAY_LEN / posts;
    for (let p = 0; p < posts; p++) {
      const pz = -BEACH_BAY_LEN / 2 + spacing * (p + 0.5);
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.042, 0.048, 1.0, 6),
        railBluePostMat
      );
      post.position.set(-13.45, 0.62, pz);
      g.add(post);
    }
  }

  // 3. Wide gently-sloped golden sand beach (-13.6 .. -44.0) descending cleanly below SEA_LEVEL
  const slopeAngle = Math.atan2(3.05, 30.4); // ~0.100 rad
  const beachSlab = new THREE.Mesh(
    new THREE.BoxGeometry(30.8, 0.75, len),
    sandMat
  );
  beachSlab.position.set(-28.8, sandLocalYAtX(-28.8) - 0.36, 0);
  beachSlab.rotation.z = slopeAngle;
  beachSlab.receiveShadow = true;
  g.add(beachSlab);

  // Darkened glistening wet-sand swash zone where incoming transparent waves surge & recede
  const wetStrip = new THREE.Mesh(
    new THREE.BoxGeometry(6.4, 0.08, len),
    wetSandMat
  );
  wetStrip.position.set(-27.2, sandLocalYAtX(-27.2) - 0.01, 0);
  wetStrip.rotation.z = slopeAngle;
  wetStrip.receiveShadow = true;
  g.add(wetStrip);

  // Low rustic timber beach fence along the dune margin
  const fenceX = -16.8;
  const fenceY = sandLocalYAtX(fenceX);
  const fRail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, len), woodFenceMat);
  fRail.position.set(fenceX, fenceY + 0.55, 0);
  const fRailLow = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, len), woodFenceMat);
  fRailLow.position.set(fenceX, fenceY + 0.28, 0);
  g.add(fRail, fRailLow);
  for (let p = -4; p <= 4; p += 2) {
    const fPost = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.78, 5), woodFenceMat);
    fPost.position.set(fenceX, fenceY + 0.36, p * 1.15);
    g.add(fPost);
  }

  const baked = bakeAndMergeGroup(g);
  if (!cutoutForRoundabout) {
    if (withStairs) beachBayStairs = baked;
    else beachBayPlain = baked;
  }
  return baked.clone(true);
}

let roundaboutBayProto: THREE.Group | null = null;
let roundaboutPlazaProto: THREE.Group | null = null;
const plazaAsphaltMat = new THREE.MeshStandardMaterial({ color: 0x343a43, roughness: 0.92 });
const laneWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.75 });
const plazaCurbMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.8 });
const plazaSidewalkMat = new THREE.MeshStandardMaterial({ color: 0xd8cfc0, roughness: 0.85 });

function getBeachBayRoundaboutProto(): THREE.Group {
  if (roundaboutBayProto) return roundaboutBayProto.clone(true);
  roundaboutBayProto = getBeachBayProto(false, true);
  return roundaboutBayProto.clone(true);
}

/**
 * Widened asphalt roundabout intersection centered at (0, 0, -2.0):
 * - Circular asphalt pad (r = 7.30m, top y = +0.018) seamlessly covering straight road markings
 * - Dual concentric white dashed roundabout lane rings & approach zebra/yield bars
 * - Curved stone curbs + custom extruded non-overlapping sidewalks on both sides
 */
function getRoundaboutPlazaProto(): THREE.Group {
  ensureCheckeredPromenadeTexture();
  if (roundaboutPlazaProto) return roundaboutPlazaProto.clone(true);

  const g = new THREE.Group();
  const centerZ = -2.0;
  const plazaR = 7.3;
  const curbMidR = 7.42;
  const halfRoadCurbX = 4.86;
  const dzMeet = Math.sqrt(plazaR * plazaR - halfRoadCurbX * halfRoadCurbX); // ~5.44m
  const thetaMeet = Math.atan2(halfRoadCurbX, dzMeet);

  // 1. Circular asphalt roundabout intersection deck (top y = +0.018 above roadMesh y = 0)
  const plazaDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(plazaR, plazaR + 0.12, 0.036, 48),
    plazaAsphaltMat
  );
  plazaDisc.position.set(0, 0.0, centerZ);
  plazaDisc.receiveShadow = true;
  g.add(plazaDisc);

  // 2. Painted white dashed roundabout lane rings around the central island (photo 2)
  [3.35, 5.25].forEach((ringR, rIdx) => {
    const dashes = rIdx === 0 ? 16 : 22;
    for (let i = 0; i < dashes; i++) {
      const a = (i / dashes) * Math.PI * 2;
      const dash = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.008, 0.78),
        laneWhiteMat
      );
      dash.position.set(Math.sin(a) * ringR, 0.022, centerZ + Math.cos(a) * ringR);
      dash.rotation.y = a + Math.PI / 2;
      g.add(dash);
    }
  });

  // White crosswalk stripes on entry (+Z) and exit (-Z) of the roundabout plaza
  [centerZ + plazaR + 0.45, centerZ - plazaR - 0.45].forEach((cz) => {
    for (let sx = -3.6; sx <= 3.6; sx += 0.9) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.008, 1.3), laneWhiteMat);
      stripe.position.set(sx, 0.01, cz);
      g.add(stripe);
    }
  });

  // 3. Curved outer stone curbs along the -X and +X roundabout arcs
  const arcSteps = 12;
  const startAngle = thetaMeet;
  const endAngle = Math.PI - thetaMeet;
  const stepAngle = (endAngle - startAngle) / arcSteps;
  const chordLen = 2 * curbMidR * Math.sin(stepAngle * 0.5) + 0.05;

  for (const side of [-1, 1]) {
    for (let i = 0; i < arcSteps; i++) {
      const a = startAngle + (i + 0.5) * stepAngle;
      const curbSeg = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.28, chordLen),
        plazaCurbMat
      );
      curbSeg.position.set(
        side * Math.sin(a) * curbMidR,
        0.02,
        centerZ + Math.cos(a) * curbMidR
      );
      curbSeg.rotation.y = side > 0 ? a : -a;
      curbSeg.receiveShadow = true;
      g.add(curbSeg);
    }

    // Straight curbs connecting the roundabout arc to segment boundaries (-22 .. +22)
    const frontStart = centerZ + dzMeet; // +3.44
    const frontLen = 22.0 - frontStart;
    const frontCurb = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.28, frontLen),
      plazaCurbMat
    );
    frontCurb.position.set(side * halfRoadCurbX, 0.02, frontStart + frontLen * 0.5);
    frontCurb.receiveShadow = true;
    g.add(frontCurb);

    const backEnd = centerZ - dzMeet; // -7.44
    const backLen = backEnd - -22.0;
    const backCurb = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.28, backLen),
      plazaCurbMat
    );
    backCurb.position.set(side * halfRoadCurbX, 0.02, -22.0 + backLen * 0.5);
    backCurb.receiveShadow = true;
    g.add(backCurb);
  }

  // 4. Exact non-overlapping extruded apron connecting coastal prom (-7.45) to outer curb face on b=1,2 (-11..+11)
  const outerCurbR = 7.58;
  const outerX = 5.02;
  const dzOuterMeet = Math.sqrt(outerCurbR * outerCurbR - outerX * outerX);
  const thetaOuterStart = Math.atan2(outerX, dzOuterMeet);
  const thetaOuterEnd = Math.PI - thetaOuterStart;

  const leftShape = new THREE.Shape();
  leftShape.moveTo(-7.45, -11.0);
  leftShape.lineTo(-outerX, -11.0);
  leftShape.lineTo(-outerX, centerZ - dzOuterMeet);
  for (let i = 0; i <= 16; i++) {
    const a = thetaOuterEnd - (i / 16) * (thetaOuterEnd - thetaOuterStart);
    leftShape.lineTo(-Math.sin(a) * outerCurbR, centerZ + Math.cos(a) * outerCurbR);
  }
  leftShape.lineTo(-outerX, 11.0);
  leftShape.lineTo(-7.45, 11.0);
  leftShape.closePath();

  const leftGeo = new THREE.ExtrudeGeometry(leftShape, { depth: 0.28, bevelEnabled: false });
  leftGeo.rotateX(Math.PI / 2);
  leftGeo.translate(0, 0.16, 0);
  const leftUv = leftGeo.attributes.uv;
  for (let i = 0; i < leftUv.count; i++) {
    leftUv.setXY(i, leftUv.getX(i) * 0.09, leftUv.getY(i) * 0.09);
  }
  const leftApron = new THREE.Mesh(leftGeo, checkeredPromMat);
  leftApron.receiveShadow = true;
  g.add(leftApron);

  // 5. Exact non-overlapping extruded right sidewalk (+5.02 .. +10.2 across -22..+22, hugging +X outer curb face)
  const rightShape = new THREE.Shape();
  rightShape.moveTo(outerX, -22.0);
  rightShape.lineTo(10.2, -22.0);
  rightShape.lineTo(10.2, 22.0);
  rightShape.lineTo(outerX, 22.0);
  rightShape.lineTo(outerX, centerZ + dzOuterMeet);
  for (let i = 0; i <= 16; i++) {
    const a = thetaOuterStart + (i / 16) * (thetaOuterEnd - thetaOuterStart);
    rightShape.lineTo(Math.sin(a) * outerCurbR, centerZ + Math.cos(a) * outerCurbR);
  }
  rightShape.lineTo(outerX, -22.0);
  rightShape.closePath();

  const rightGeo = new THREE.ExtrudeGeometry(rightShape, { depth: 0.28, bevelEnabled: false });
  rightGeo.rotateX(Math.PI / 2);
  rightGeo.translate(0, 0.16, 0);
  const rightSidewalk = new THREE.Mesh(rightGeo, plazaSidewalkMat);
  rightSidewalk.receiveShadow = true;
  g.add(rightSidewalk);

  roundaboutPlazaProto = bakeAndMergeGroup(g);
  return roundaboutPlazaProto.clone(true);
}

/**
 * Curved white-concrete & warm teak wooden bench wall with glowing golden LED strip underneath
 * plus circular grass turf planter.
 */
function getLedCurvedBenchWall(): THREE.Group {
  if (ledBenchProto) return ledBenchProto.clone(true);

  const g = new THREE.Group();
  const slices = 5;
  const sliceLen = 1.65;
  for (let i = 0; i < slices; i++) {
    const sz = (i - 2) * (sliceLen - 0.08);
    const curveX = Math.sin((i / 4) * Math.PI) * 0.65;

    const baseWall = new THREE.Mesh(
      new THREE.BoxGeometry(0.88, 0.44, sliceLen),
      benchWhiteMat
    );
    baseWall.position.set(curveX, 0.22, sz);
    baseWall.castShadow = true;
    baseWall.receiveShadow = true;

    const woodSeat = new THREE.Mesh(
      new THREE.BoxGeometry(1.06, 0.1, sliceLen + 0.04),
      benchTeakWoodMat
    );
    woodSeat.position.set(curveX, 0.49, sz);
    woodSeat.castShadow = true;

    const ledRibbon = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.06, sliceLen + 0.04),
      benchLedMat
    );
    ledRibbon.position.set(curveX + 0.46, 0.42, sz);
    g.add(baseWall, woodSeat, ledRibbon);
  }

  // Circular grass turf ring beside bench (raised 5mm to prevent coplanar Z-fighting with deck)
  const grassDisk = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.2, 0.08, 16), grassCircleMat);
  grassDisk.position.set(-1.75, 0.045, 0);
  g.add(grassDisk);

  ledBenchProto = bakeAndMergeGroup(g);
  return ledBenchProto.clone(true);
}

/**
 * Slender Y-branch double-arm modern Sablettes streetlight.
 */
function getSablettesYLamp(): THREE.Group {
  if (yLampProto) return yLampProto.clone(true);

  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.26, 0.48), lampBaseWhiteMat);
  base.position.y = 0.13;
  g.add(base);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 6.2, 8), silverLampPoleMat);
  mast.position.set(-0.22, 3.1, 0);
  mast.rotation.z = 0.08;
  mast.castShadow = true;
  g.add(mast);

  const topArm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.45, 6), silverLampPoleMat);
  topArm.position.set(0.18, 6.12, 0);
  topArm.rotation.z = 1.25;
  const topHead = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.09, 0.24), lampHeadGlowMat);
  topHead.position.set(0.86, 6.32, 0);
  g.add(topArm, topHead);

  const sideArm = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.045, 1.55, 6), silverLampPoleMat);
  sideArm.position.set(-0.98, 4.78, 0);
  sideArm.rotation.z = -1.05;
  const sideHead = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.08, 0.22), lampHeadGlowMat);
  sideHead.position.set(-1.62, 5.14, 0);
  g.add(sideArm, sideHead);

  yLampProto = bakeAndMergeGroup(g);
  return yLampProto.clone(true);
}

function createUmbrella(blue: boolean): THREE.Group {
  const cached = umbrellaProtos.get(blue);
  if (cached) return cached.clone(true);

  const umb = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 8), poleMat);
  pole.position.y = 1.2;
  const canopy = new THREE.Mesh(
    new THREE.ConeGeometry(1.5, 0.65, 10),
    blue ? umbrellaBlueMat : umbrellaRedMat
  );
  canopy.position.y = 2.3;
  umb.add(pole, canopy);

  const baked = bakeAndMergeGroup(umb);
  umbrellaProtos.set(blue, baked);
  return baked.clone(true);
}

export function buildSablettesScenery(container: THREE.Group, segIndex: number) {
  ensureCheckeredPromenadeTexture();
  const segCenterZ = -segIndex * SEGMENT_LENGTH;
  const segBaseY = terrainHeightAt(segCenterZ);
  const localSeg = ((segIndex % 6) + 6) % 6;

  // 1. Entry segment (localSeg === 0): Centered Illuminated Fountain Rond-Point ("شاطئ الصابلات يرحب بكم")
  if (localSeg === 0) {
    const plaza = getRoundaboutPlazaProto();
    container.add(plaza);

    const rondPoint = createSablettesRondPoint();
    rondPoint.position.set(0, 0.018, -2.0);
    container.add(rondPoint);
  }

  // 2. Modular Sablettes Checkered Promenade Bays + Stairs + Sloped Golden Beach
  for (let b = 0; b < BEACH_BAYS; b++) {
    const bz = -SEGMENT_LENGTH / 2 + BEACH_BAY_LEN * (b + 0.5);
    const wz = segCenterZ + bz;
    const dy = terrainHeightAt(wz) - segBaseY;
    const slope = terrainSlopeAt(wz);

    const isRoundaboutMidBay = localSeg === 0 && (b === 1 || b === 2);
    const withStairs = !isRoundaboutMidBay && (localSeg + b) % 2 === 1 && b === 1;
    const bay = isRoundaboutMidBay
      ? getBeachBayRoundaboutProto()
      : getBeachBayProto(withStairs);
    bay.position.set(0, dy, bz);
    bay.rotation.x = slope;
    container.add(bay);

    // Coastal palms & Y-lamps alternating along promenade (shifted slightly seaward around roundabout curve)
    const palm = createPalmTree(10.0 + (b % 2) * 1.1);
    palm.position.set(isRoundaboutMidBay ? -8.9 : -6.4, dy + 0.16, bz);
    container.add(palm);

    const yLamp = getSablettesYLamp();
    yLamp.position.set(-12.6, dy + 0.16, bz - BEACH_BAY_LEN * 0.42);
    container.add(yLamp);

    // Signature curved white-and-teak LED illuminated bench wall along promenade
    if (b % 2 === 0 && !isRoundaboutMidBay && !(localSeg === 5 && b === 0)) {
      const ledBench = getLedCurvedBenchWall();
      ledBench.position.set(-9.2, dy + 0.16, bz);
      container.add(ledBench);
    }
  }

  // 3. Natural dune scrub & neat double rows of Red Beach Umbrellas across the golden sand
  for (let i = 0; i < 3; i++) {
    const dz = -14 + i * 14;
    const wz = segCenterZ + dz;
    const dy = terrainHeightAt(wz) - segBaseY;

    const duneX = -15.2 - (i % 2) * 1.4;
    const dune = new THREE.Mesh(duneGeo, getSandMaterial());
    dune.scale.set(1.3, 0.32, 2.0);
    dune.position.set(duneX, dy + sandLocalYAtX(duneX) - 0.14, dz);
    container.add(dune);

    const scrubX = -15.4;
    const scrub = new THREE.Mesh(scrubGeo, duneScrubMat);
    scrub.position.set(scrubX, dy + sandLocalYAtX(scrubX) + 0.18, dz + 2.5);
    container.add(scrub);

    // Front & back rows of classic red Les Sablettes sun umbrellas on dry sand
    [-19.2, -23.0].forEach((umbX, rowIdx) => {
      const minAboveSea = SEA_LEVEL - segBaseY + 0.42;
      const umbY = Math.max(dy + sandLocalYAtX(umbX) - 0.04, minAboveSea);
      const umb = createUmbrella((localSeg + i + rowIdx) % 4 === 3);
      umb.position.set(umbX, umbY, dz - 2 + rowIdx * 4.5);
      container.add(umb);
    });
  }

  // 4. Final segment of Sablettes (localSeg === 5): Salamandre Entry Plaque ("صلامندر") before corniche!
  if (localSeg === 5) {
    const plaqueDy = terrainHeightAt(segCenterZ - 18.0) - segBaseY;
    const plaque = createSalamandreEntryPlaque();
    plaque.position.set(-7.2, plaqueDy + 0.16, -18.0);
    plaque.rotation.y = 0.28;
    container.add(plaque);
  }

  // 5. Right-Side (+X): White Arched Mediterranean Beachfront Pavilions & Blue-White Striped Umbrellas
  const hasLighthouse = localSeg === 3;
  if (hasLighthouse) {
    const pavilionR = createSablettesArcadePavilion();
    pavilionR.rotation.y = -Math.PI / 2;
    pavilionR.position.set(14.5, 0.16, -14.5);
    container.add(pavilionR);

    const muralBuilding = createSalamandreMuralBuilding();
    muralBuilding.position.set(14.6, 0, 5.0);
    container.add(muralBuilding);

    const palmR = createPalmTree(9.2);
    palmR.position.set(6.4, 0.16, -5.0);
    container.add(palmR);
  } else {
    const stepZ = SEGMENT_LENGTH / 2;
    for (let i = 0; i < 2; i++) {
      const zPos = -SEGMENT_LENGTH / 2 + stepZ * (i + 0.5);
      if (i === 0 || localSeg % 2 === 0) {
        const pavilion = createSablettesArcadePavilion();
        pavilion.rotation.y = -Math.PI / 2;
        pavilion.position.set(14.5, 0.16, zPos);
        container.add(pavilion);
      } else {
        const villa = createMostaBuilding({
          width: 14.2,
          depth: 8.0,
          height: 7.2 + ((segIndex + i) % 2) * 2.4,
          style: 'coastal',
          wallColor: 'white',
          signLabel: 'Plage Les Sablettes',
        });
        villa.rotation.y = -Math.PI / 2;
        villa.position.set(14.5, 0, zPos);
        container.add(villa);
      }
    }

    [-13.5, 13.5].forEach((pz) => {
      const palmR = createPalmTree(9.2);
      palmR.position.set(6.4, 0.16, pz);
      container.add(palmR);
    });
  }
}

export function disposeSablettesCache() {
  const disposeGroup = (g: THREE.Group | null) => {
    if (!g) return;
    g.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).geometry.dispose();
      }
    });
  };
  disposeGroup(beachBayPlain);
  beachBayPlain = null;
  disposeGroup(beachBayStairs);
  beachBayStairs = null;
  disposeGroup(roundaboutBayProto);
  roundaboutBayProto = null;
  disposeGroup(roundaboutPlazaProto);
  roundaboutPlazaProto = null;
  disposeGroup(yLampProto);
  yLampProto = null;
  disposeGroup(ledBenchProto);
  ledBenchProto = null;
  umbrellaProtos.forEach(disposeGroup);
  umbrellaProtos.clear();

  if (checkeredTileTex) {
    checkeredTileTex.dispose();
    checkeredTileTex = null;
    checkeredPromMat.map = null;
  }
  if (sandMatCached) {
    sandMatCached.dispose();
    sandMatCached = null;
  }
}
