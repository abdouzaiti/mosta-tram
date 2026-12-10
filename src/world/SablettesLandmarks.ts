import * as THREE from 'three';
import { bakeAndMergeGroup } from './BuildingGenerator';

const curbStoneMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.82 });
const grassRingMat = new THREE.MeshStandardMaterial({ color: 0x2e6f33, roughness: 0.92 });
const poolRimMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.72 });
const darkBarMat = new THREE.MeshStandardMaterial({
  color: 0x1e293b,
  roughness: 0.4,
  metalness: 0.75,
});
const ledStripMat = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  emissive: 0xe0f2fe,
  emissiveIntensity: 2.5,
});
const poolWaterMat = new THREE.MeshStandardMaterial({
  color: 0x38bdf8,
  emissive: 0x0284c7,
  emissiveIntensity: 0.95,
  roughness: 0.15,
  metalness: 0.2,
});
const sprayMat = new THREE.MeshStandardMaterial({
  color: 0xf8fafc,
  emissive: 0xe0f2fe,
  emissiveIntensity: 0.8,
  roughness: 0.3,
  transparent: true,
  opacity: 0.88,
});

// White arched beach pavilion + striped café umbrella materials (matching photo 2)
const stuccoWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.78 });
const archShadowMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 });
const darkWinMat = new THREE.MeshPhysicalMaterial({
  color: 0x0f1f30,
  roughness: 0.1,
  metalness: 0.6,
  clearcoat: 0.9,
});
const patioFloorMat = new THREE.MeshStandardMaterial({ color: 0xdfd6c7, roughness: 0.86 });
const patioWallMat = new THREE.MeshStandardMaterial({ color: 0xe7dfd1, roughness: 0.82 });
const poleMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.4, metalness: 0.6 });
const tableYellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.65 });

let signTex: THREE.CanvasTexture | null = null;
let signMat: THREE.MeshStandardMaterial | null = null;
let endSignTex: THREE.CanvasTexture | null = null;
let endSignMat: THREE.MeshStandardMaterial | null = null;
let stripeTex: THREE.CanvasTexture | null = null;
let stripeUmbrellaMat: THREE.MeshStandardMaterial | null = null;

let rondPointProto: THREE.Group | null = null;
let endRondPointProto: THREE.Group | null = null;
let pavilionProto: THREE.Group | null = null;

function ensureLandmarkTextures() {
  if (!signTex) {
    const w = 1024;
    const h = 256;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);

    // Subtle vertical railing grille bars behind lettering like the reference render
    ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
    for (let x = 16; x < w; x += 28) {
      ctx.fillRect(x, 0, 4, h);
    }

    // Crisp bright white LED baseline ribbon
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(0, h - 18, w, 12);

    // Illuminated bold Arabic lettering: "شاطئ الصابلات يرحب بكم"
    ctx.save();
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.shadowColor = '#7dd3fc';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 84px "Geeza Pro", "Tahoma", "Arial", sans-serif';
    ctx.fillText('شاطئ الصابلات يرحب بكم', w / 2, 148);
    ctx.restore();

    signTex = new THREE.CanvasTexture(canvas);
    signTex.colorSpace = THREE.SRGBColorSpace;
    signTex.anisotropy = 8;
    if (!signMat) {
      signMat = new THREE.MeshStandardMaterial({
        map: signTex,
        emissive: 0xffffff,
        emissiveMap: signTex,
        emissiveIntensity: 0.85,
        roughness: 0.35,
        side: THREE.DoubleSide,
      });
    } else {
      signMat.map = signTex;
      signMat.emissiveMap = signTex;
      signMat.needsUpdate = true;
    }
  }

  if (!endSignTex) {
    const w = 1024;
    const h = 256;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#0c1c36';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
    for (let x = 16; x < w; x += 28) {
      ctx.fillRect(x, 0, 4, h);
    }

    ctx.fillStyle = '#fde047';
    ctx.fillRect(0, h - 18, w, 12);

    ctx.save();
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.shadowColor = '#facc15';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 78px "Geeza Pro", "Tahoma", "Arial", sans-serif';
    ctx.fillText('طريق الكورنيش • صلامندر', w / 2, 146);
    ctx.restore();

    endSignTex = new THREE.CanvasTexture(canvas);
    endSignTex.colorSpace = THREE.SRGBColorSpace;
    endSignTex.anisotropy = 8;
    if (!endSignMat) {
      endSignMat = new THREE.MeshStandardMaterial({
        map: endSignTex,
        emissive: 0xffffff,
        emissiveMap: endSignTex,
        emissiveIntensity: 0.8,
        roughness: 0.35,
        side: THREE.DoubleSide,
      });
    } else {
      endSignMat.map = endSignTex;
      endSignMat.emissiveMap = endSignTex;
      endSignMat.needsUpdate = true;
    }
  }

  if (!stripeTex) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    const stripes = 12;
    const sw = c.width / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#1d4ed8' : '#f8fafc';
      ctx.fillRect(i * sw, 0, sw, c.height);
    }
    stripeTex = new THREE.CanvasTexture(c);
    stripeTex.colorSpace = THREE.SRGBColorSpace;
    stripeTex.wrapS = THREE.RepeatWrapping;
    if (!stripeUmbrellaMat) {
      stripeUmbrellaMat = new THREE.MeshStandardMaterial({
        map: stripeTex,
        roughness: 0.65,
      });
    } else {
      stripeUmbrellaMat.map = stripeTex;
      stripeUmbrellaMat.needsUpdate = true;
    }
  }
}

/**
 * Circular illuminated fountain Rond-Point in the middle of the Les Sablettes boulevard:
 * - Stepped stone outer curb (radius 1.92m) leaving Left (-2.65m) and Right (+2.65m) lanes clear
 * - Green grass ring dotted with 12 bright white LED uplights
 * - Illuminated curved "شاطئ الصابلات يرحب بكم" welcome sign facing +Z toward approaching runner
 * - Glowing turquoise water basin & multi-jet spraying fountain plumes
 */
export function createSablettesRondPoint(): THREE.Group {
  ensureLandmarkTextures();
  if (rondPointProto) return rondPointProto.clone(true);

  const g = new THREE.Group();

  // 1. Stepped stone outer curb (radius 1.92m -> clean 0.73m clearance to Left/Right lane centers)
  const outerCurb = new THREE.Mesh(
    new THREE.CylinderGeometry(1.88, 1.95, 0.18, 36),
    curbStoneMat
  );
  outerCurb.position.y = 0.09;
  outerCurb.receiveShadow = true;
  outerCurb.castShadow = true;
  g.add(outerCurb);

  const grassRing = new THREE.Mesh(
    new THREE.CylinderGeometry(1.74, 1.79, 0.23, 36),
    grassRingMat
  );
  grassRing.position.y = 0.115;
  grassRing.receiveShadow = true;
  g.add(grassRing);

  // 12 circular white LED uplights embedded around the grass island ring
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const spot = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 10), ledStripMat);
    spot.position.set(Math.cos(angle) * 1.59, 0.24, Math.sin(angle) * 1.59);
    g.add(spot);
  }

  // 2. Fountain basin concrete rim + bright white LED base halo
  const basinBase = new THREE.Mesh(
    new THREE.CylinderGeometry(1.4, 1.44, 0.72, 36),
    poolRimMat
  );
  basinBase.position.y = 0.48;
  basinBase.castShadow = true;
  basinBase.receiveShadow = true;
  g.add(basinBase);

  const neonRing = new THREE.Mesh(
    new THREE.CylinderGeometry(1.47, 1.47, 0.08, 36),
    ledStripMat
  );
  neonRing.position.y = 0.3;
  g.add(neonRing);

  // Vertical metal bars & curved glowing "شاطئ الصابلات يرحب بكم" welcome sign centered toward +Z
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.68, 0.035), darkBarMat);
    bar.position.set(Math.cos(a) * 1.46, 0.56, Math.sin(a) * 1.46);
    g.add(bar);
  }

  const signArc = new THREE.Mesh(
    new THREE.CylinderGeometry(1.52, 1.52, 0.62, 28, 1, true, -1.25, 2.5),
    signMat!
  );
  signArc.position.y = 0.62;
  g.add(signArc);

  // 3. Illuminated turquoise fountain pool & multi-jet white water plumes
  const waterPool = new THREE.Mesh(
    new THREE.CylinderGeometry(1.28, 1.28, 0.08, 32),
    poolWaterMat
  );
  waterPool.position.y = 0.85;
  g.add(waterPool);

  const centralColumn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.3, 2.15, 10),
    sprayMat
  );
  centralColumn.position.y = 1.92;
  g.add(centralColumn);

  const plumeCrown = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), sprayMat);
  plumeCrown.scale.set(1.25, 0.85, 1.25);
  plumeCrown.position.y = 3.02;
  g.add(plumeCrown);

  // 10 parabolic white water spray jets arching outward into the pool
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.13, 1.45, 6), sprayMat);
    jet.position.set(Math.cos(a) * 0.58, 1.55, Math.sin(a) * 0.58);
    jet.rotation.z = -Math.cos(a) * 0.64;
    jet.rotation.x = Math.sin(a) * 0.64;
    g.add(jet);
  }

  const splashRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.86, 0.08, 8, 24),
    sprayMat
  );
  splashRing.rotation.x = Math.PI / 2;
  splashRing.position.y = 0.89;
  g.add(splashRing);

  rondPointProto = bakeAndMergeGroup(g);
  return rondPointProto.clone(true);
}

/**
 * Second illuminated roundabout monument at the exit of Les Sablettes (leading onto Route du Littoral):
 * - Matching 1.92m island curb + grass border + 12 uplights leaving left/right lanes open
 * - Tiered stone pedestal fountain with sculpted coastal obelisk/beacon spire & warm gold LED halo
 * - Curved glowing directional sign ("طريق الكورنيش • صلامندر") facing approaching runners
 */
export function createSablettesEndRondPoint(): THREE.Group {
  ensureLandmarkTextures();
  if (endRondPointProto) return endRondPointProto.clone(true);

  const g = new THREE.Group();

  const outerCurb = new THREE.Mesh(
    new THREE.CylinderGeometry(1.88, 1.95, 0.18, 36),
    curbStoneMat
  );
  outerCurb.position.y = 0.09;
  outerCurb.receiveShadow = true;
  outerCurb.castShadow = true;
  g.add(outerCurb);

  const grassRing = new THREE.Mesh(
    new THREE.CylinderGeometry(1.74, 1.79, 0.23, 36),
    grassRingMat
  );
  grassRing.position.y = 0.115;
  grassRing.receiveShadow = true;
  g.add(grassRing);

  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const spot = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 10), ledStripMat);
    spot.position.set(Math.cos(angle) * 1.59, 0.24, Math.sin(angle) * 1.59);
    g.add(spot);
  }

  const basinBase = new THREE.Mesh(
    new THREE.CylinderGeometry(1.38, 1.44, 0.7, 36),
    poolRimMat
  );
  basinBase.position.y = 0.47;
  basinBase.castShadow = true;
  basinBase.receiveShadow = true;
  g.add(basinBase);

  const neonRing = new THREE.Mesh(
    new THREE.CylinderGeometry(1.46, 1.46, 0.08, 36),
    ledStripMat
  );
  neonRing.position.y = 0.3;
  g.add(neonRing);

  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.66, 0.035), darkBarMat);
    bar.position.set(Math.cos(a) * 1.45, 0.56, Math.sin(a) * 1.45);
    g.add(bar);
  }

  const signArc = new THREE.Mesh(
    new THREE.CylinderGeometry(1.52, 1.52, 0.6, 28, 1, true, -1.25, 2.5),
    endSignMat!
  );
  signArc.position.y = 0.62;
  g.add(signArc);

  const waterPool = new THREE.Mesh(
    new THREE.CylinderGeometry(1.26, 1.26, 0.08, 32),
    poolWaterMat
  );
  waterPool.position.y = 0.84;
  g.add(waterPool);

  // Upper tiered bowl + coastal spire monument in center of pool
  const tierPedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.48, 0.62, 0.75, 16),
    curbStoneMat
  );
  tierPedestal.position.y = 1.2;
  const upperBowl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.88, 0.42, 0.28, 20),
    poolRimMat
  );
  upperBowl.position.y = 1.62;
  const upperWater = new THREE.Mesh(
    new THREE.CylinderGeometry(0.8, 0.8, 0.05, 20),
    poolWaterMat
  );
  upperWater.position.y = 1.76;

  const beaconPillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.28, 1.55, 8),
    stuccoWhiteMat
  );
  beaconPillar.position.y = 2.45;
  const beaconCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 12, 10),
    ledStripMat
  );
  beaconCrown.position.y = 3.35;

  g.add(tierPedestal, upperBowl, upperWater, beaconPillar, beaconCrown);

  // Cascading water jets around upper bowl
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.1, 1.05, 6), sprayMat);
    jet.position.set(Math.cos(a) * 0.62, 1.32, Math.sin(a) * 0.62);
    jet.rotation.z = -Math.cos(a) * 0.58;
    jet.rotation.x = Math.sin(a) * 0.58;
    g.add(jet);
  }

  endRondPointProto = bakeAndMergeGroup(g);
  return endRondPointProto.clone(true);
}

/**
 * White Mediterranean arched beachfront café pavilion + blue-and-white striped patio umbrellas
 * matching the left side of the Sablettes photo.
 */
export function createSablettesArcadePavilion(): THREE.Group {
  ensureLandmarkTextures();
  if (pavilionProto) return pavilionProto.clone(true);

  const g = new THREE.Group();
  const w = 13.8;
  const d = 5.8;
  const h = 7.4;

  // Main upper white stucco body
  const upperMass = new THREE.Mesh(new THREE.BoxGeometry(w, h - 3.6, d), stuccoWhiteMat);
  upperMass.position.set(0, 3.6 + (h - 3.6) / 2, 0);
  upperMass.castShadow = true;
  upperMass.receiveShadow = true;
  g.add(upperMass);

  // Back wall behind ground-floor arched colonnade
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(w, 3.6, d - 1.4), archShadowMat);
  backWall.position.set(0, 1.8, -0.7);
  g.add(backWall);

  // Ground-floor arched colonnade piers (5 bays) + semi-circular arch spandrels
  const bays = 5;
  const bayW = w / bays;
  for (let b = 0; b <= bays; b++) {
    const px = -w / 2 + b * bayW;
    const pier = new THREE.Mesh(new THREE.BoxGeometry(0.42, 3.6, 0.65), stuccoWhiteMat);
    pier.position.set(px, 1.8, d / 2 - 0.32);
    pier.castShadow = true;
    g.add(pier);
  }

  for (let b = 0; b < bays; b++) {
    const cx = -w / 2 + (b + 0.5) * bayW;
    // Upper spandrel lintel over arch + left/right haunches forming arched silhouette
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(bayW, 0.85, 0.65), stuccoWhiteMat);
    lintel.position.set(cx, 3.22, d / 2 - 0.32);
    g.add(lintel);

    [-0.9, 0.9].forEach((hx) => {
      const haunch = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.65, 0.62), stuccoWhiteMat);
      haunch.position.set(cx + hx, 2.55, d / 2 - 0.32);
      g.add(haunch);
    });

    // Upper floor dark window pair
    [-0.52, 0.52].forEach((wx) => {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.25, 0.14), darkWinMat);
      win.position.set(cx + wx, 5.35, d / 2 + 0.02);
      g.add(win);
    });
  }

  // Clean white parapet trim & roof penthouse blocks
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.28, d + 0.35), stuccoWhiteMat);
  cornice.position.set(0, h + 0.14, 0);
  g.add(cornice);

  [-3.8, 3.8].forEach((rx) => {
    const block = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 2.2), stuccoWhiteMat);
    block.position.set(rx, h + 0.6, 0);
    g.add(block);
  });

  // Elevated terrace café deck + low cream perimeter wall + 4 blue-white striped café umbrellas
  const patio = new THREE.Mesh(new THREE.BoxGeometry(w, 0.28, 3.8), patioFloorMat);
  patio.position.set(0, 0.14, d / 2 + 1.9);
  patio.receiveShadow = true;
  g.add(patio);

  const patioCurb = new THREE.Mesh(new THREE.BoxGeometry(w, 0.42, 0.22), patioWallMat);
  patioCurb.position.set(0, 0.21, d / 2 + 3.72);
  g.add(patioCurb);

  [-4.8, -1.6, 1.6, 4.8].forEach((ux) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 8), poleMat);
    pole.position.set(ux, 1.35, d / 2 + 2.0);
    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(1.48, 0.62, 12),
      stripeUmbrellaMat!
    );
    canopy.position.set(ux, 2.45, d / 2 + 2.0);
    const table = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.08, 8), tableYellowMat);
    table.position.set(ux, 0.95, d / 2 + 2.0);
    g.add(pole, canopy, table);
  });

  pavilionProto = bakeAndMergeGroup(g);
  return pavilionProto.clone(true);
}

export function disposeSablettesLandmarkCache() {
  const disposeGroup = (g: THREE.Group | null) => {
    if (!g) return;
    g.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).geometry.dispose();
      }
    });
  };
  disposeGroup(rondPointProto);
  rondPointProto = null;
  disposeGroup(endRondPointProto);
  endRondPointProto = null;
  disposeGroup(pavilionProto);
  pavilionProto = null;

  if (signMat) {
    signMat.dispose();
    signMat = null;
  }
  if (signTex) {
    signTex.dispose();
    signTex = null;
  }
  if (endSignMat) {
    endSignMat.dispose();
    endSignMat = null;
  }
  if (endSignTex) {
    endSignTex.dispose();
    endSignTex = null;
  }
  if (stripeUmbrellaMat) {
    stripeUmbrellaMat.dispose();
    stripeUmbrellaMat = null;
  }
  if (stripeTex) {
    stripeTex.dispose();
    stripeTex = null;
  }
}
