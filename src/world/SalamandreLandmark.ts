import * as THREE from 'three';
import { bakeAndMergeGroup } from './BuildingGenerator';
import { safeRoundRect, textureLibrary } from './ProceduralTextures';

const stuccoNormal = textureLibrary.getStuccoNormalMap();
const wallNormalScale = new THREE.Vector2(0.45, 0.45);

const mats = {
  ochrePlaster: new THREE.MeshStandardMaterial({
    color: 0xd4a46a,
    normalMap: stuccoNormal,
    normalScale: wallNormalScale,
    roughness: 0.88,
  }),
  sandTrim: new THREE.MeshStandardMaterial({
    color: 0xdec199,
    normalMap: stuccoNormal,
    normalScale: wallNormalScale,
    roughness: 0.85,
  }),
  whiteBase: new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    normalMap: stuccoNormal,
    normalScale: wallNormalScale,
    roughness: 0.78,
  }),
  royalBlue: new THREE.MeshStandardMaterial({
    color: 0x1649a8,
    roughness: 0.55,
    metalness: 0.12,
  }),
  roofBandNavy: new THREE.MeshStandardMaterial({
    color: 0x1e3a6e,
    roughness: 0.65,
  }),
  darkGlass: new THREE.MeshPhysicalMaterial({
    color: 0x0f1f30,
    roughness: 0.08,
    metalness: 0.65,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.8,
  }),
  darkFrame: new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.5,
    metalness: 0.45,
  }),
  rollDoorWhite: new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.45,
    metalness: 0.2,
  }),
  tankBlue: new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.45,
  }),
  concretePlaza: new THREE.MeshStandardMaterial({
    color: 0xd6d3cd,
    roughness: 0.9,
  }),
  foliageGreen: new THREE.MeshStandardMaterial({
    color: 0x2b6e32,
    roughness: 0.82,
  }),
};

let muralMat: THREE.MeshStandardMaterial | null = null;
let muralTex: THREE.CanvasTexture | null = null;
let landmarkProto: THREE.Group | null = null;

let entryPlaqueMat: THREE.MeshStandardMaterial | null = null;
let entryPlaqueTex: THREE.CanvasTexture | null = null;
let entryPlaqueProto: THREE.Group | null = null;

const plaqueFrameMat = new THREE.MeshStandardMaterial({
  color: 0xcbd5e1,
  roughness: 0.28,
  metalness: 0.78,
});
const plaqueGlowMat = new THREE.MeshStandardMaterial({
  color: 0xfffbeb,
  emissive: 0xfef08a,
  emissiveIntensity: 2.0,
});
const plaqueAquaMat = new THREE.MeshStandardMaterial({
  color: 0x7ec4b6,
  roughness: 0.65,
});

function getEntryPlaqueMaterial(): THREE.MeshStandardMaterial {
  if (entryPlaqueMat) return entryPlaqueMat;

  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Deep Mediterranean coastal navy-to-cerulean gradient
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#09244d');
  bg.addColorStop(0.5, '#0f4488');
  bg.addColorStop(1, '#082c5e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle decorative horizontal wave ribbons across lower edge
  ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
  ctx.beginPath();
  ctx.moveTo(0, 388);
  ctx.bezierCurveTo(280, 345, 620, 435, w, 372);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(126, 196, 182, 0.28)';
  ctx.beginPath();
  ctx.moveTo(0, 428);
  ctx.bezierCurveTo(320, 462, 700, 392, w, 438);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  // Crisp double coastal border (white outer, warm gold inner)
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 10;
  ctx.strokeRect(18, 18, w - 36, h - 36);
  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 4;
  ctx.strokeRect(32, 32, w - 64, h - 64);

  // Top bilingual header
  ctx.fillStyle = '#bae6fd';
  ctx.textAlign = 'center';
  ctx.font = '700 28px "Inter", "Segoe UI", Arial, sans-serif';
  ctx.fillText('CORNICHE DE MOSTAGANEM  •  ALGERIE', w / 2, 92);

  // Hero Arabic calligraphy: "صلامندر"
  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.font = 'bold 172px "Geeza Pro", "Tahoma", "Arial", sans-serif';
  ctx.fillStyle = 'rgba(4, 15, 36, 0.55)';
  ctx.fillText('صلامندر', w / 2 + 5, 294);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 4;
  ctx.strokeText('صلامندر', w / 2, 286);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('صلامندر', w / 2, 286);
  ctx.restore();

  // Bottom ribbon text
  ctx.fillStyle = '#fde68a';
  ctx.textAlign = 'center';
  ctx.font = '700 34px "Tahoma", "Inter", Arial, sans-serif';
  ctx.fillText('كورنيش صلامندر   •   SALAMANDRE', w / 2, 415);

  entryPlaqueTex = new THREE.CanvasTexture(canvas);
  entryPlaqueTex.colorSpace = THREE.SRGBColorSpace;
  entryPlaqueTex.anisotropy = 8;
  entryPlaqueTex.needsUpdate = true;

  entryPlaqueMat = new THREE.MeshStandardMaterial({
    map: entryPlaqueTex,
    roughness: 0.34,
    metalness: 0.08,
    emissive: 0x0a2e5c,
    emissiveMap: entryPlaqueTex,
    emissiveIntensity: 0.32,
  });
  return entryPlaqueMat;
}

/**
 * Generates a crisp 1024x1024 painted wall mural texture faithful to the iconic
 * Mostaganem Salamandre seafront building ("مستغانم بحر العيون" + Cap Ivi lighthouse).
 */
function getLighthouseMuralMaterial(): THREE.MeshStandardMaterial {
  if (muralMat) return muralMat;

  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // 1. Bright cerulean-cyan painted sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, size);
  skyGrad.addColorStop(0, '#0ea5e9');
  skyGrad.addColorStop(0.42, '#22c1f1');
  skyGrad.addColorStop(0.78, '#7ddcf8');
  skyGrad.addColorStop(1, '#38bdf8');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, size, size);

  // Subtle painted wall plaster grain
  for (let i = 0; i < 1800; i++) {
    const gx = ((i * 397) % size);
    const gy = ((i * 719) % size);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,40,80,0.025)';
    ctx.fillRect(gx, gy, 3, 3);
  }

  // 2. Soft painted white clouds
  const drawCloud = (cx: number, cy: number, rx: number, ry: number, alpha = 0.78) => {
    ctx.save();
    ctx.fillStyle = `rgba(244, 250, 255, ${alpha})`;
    for (let k = -2; k <= 2; k++) {
      ctx.beginPath();
      ctx.ellipse(
        cx + k * rx * 0.42,
        cy + Math.abs(k) * ry * 0.18,
        rx * (1 - Math.abs(k) * 0.16),
        ry * (1 - Math.abs(k) * 0.14),
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
    ctx.restore();
  };

  drawCloud(190, 410, 115, 42, 0.72);
  drawCloud(825, 345, 110, 38, 0.76);
  drawCloud(870, 565, 95, 32, 0.62);
  drawCloud(150, 620, 88, 30, 0.58);

  // 3. Arabic calligraphy top-left ("مستغانم / بحر العيون")
  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(10, 32, 68, 0.25)';
  ctx.font = 'bold 72px "Geeza Pro", "Tahoma", "Arial", sans-serif';
  ctx.fillText('مستغانم', 303, 152);
  ctx.font = 'bold 58px "Geeza Pro", "Tahoma", "Arial", sans-serif';
  ctx.fillText('بحر العيون', 313, 226);

  ctx.fillStyle = '#0c234b';
  ctx.font = 'bold 72px "Geeza Pro", "Tahoma", "Arial", sans-serif';
  ctx.fillText('مستغانم', 300, 148);
  ctx.font = 'bold 58px "Geeza Pro", "Tahoma", "Arial", sans-serif';
  ctx.fillText('بحر العيون', 310, 222);
  ctx.restore();

  // 4. Lighthouse tower (center-right bias like photo)
  const lx = 575;

  // Finial cross / mast & ball
  ctx.strokeStyle = '#1e3a5f';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(lx, 96);
  ctx.lineTo(lx, 212);
  ctx.moveTo(lx - 26, 134);
  ctx.lineTo(lx + 26, 134);
  ctx.stroke();

  // Cupola dome & lantern cap
  const domeGrad = ctx.createLinearGradient(lx - 82, 200, lx + 82, 280);
  domeGrad.addColorStop(0, '#5a9ec4');
  domeGrad.addColorStop(0.5, '#2b5878');
  domeGrad.addColorStop(1, '#102438');
  ctx.fillStyle = domeGrad;
  ctx.beginPath();
  ctx.arc(lx, 212, 20, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(lx - 20, 224);
  ctx.quadraticCurveTo(lx - 85, 255, lx - 92, 310);
  ctx.lineTo(lx + 92, 310);
  ctx.quadraticCurveTo(lx + 85, 255, lx + 20, 224);
  ctx.closePath();
  ctx.fill();

  // Bright glazed lantern housing
  const lanternGrad = ctx.createLinearGradient(lx - 96, 310, lx + 96, 310);
  lanternGrad.addColorStop(0, '#bae6fd');
  lanternGrad.addColorStop(0.45, '#f0f9ff');
  lanternGrad.addColorStop(0.85, '#7dd3fc');
  lanternGrad.addColorStop(1, '#38bdf8');
  ctx.fillStyle = lanternGrad;
  ctx.fillRect(lx - 94, 310, 188, 125);

  // Dark astragal lantern bars & diamond mullions
  ctx.strokeStyle = '#173753';
  ctx.lineWidth = 5;
  ctx.strokeRect(lx - 94, 310, 188, 125);
  for (let mx = -62; mx <= 62; mx += 31) {
    ctx.beginPath();
    ctx.moveTo(lx + mx, 310);
    ctx.lineTo(lx + mx, 435);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(lx - 94, 372);
  ctx.lineTo(lx + 94, 372);
  ctx.stroke();

  // Gallery balcony rim & dark railing
  ctx.fillStyle = '#475569';
  ctx.fillRect(lx - 118, 435, 236, 22);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(lx - 114, 412, 228, 6);
  for (let rx = -110; rx <= 110; rx += 18) {
    ctx.fillRect(lx + rx, 412, 4, 24);
  }

  // Corbelled stone upper collar
  const collarGrad = ctx.createLinearGradient(lx - 122, 457, lx + 122, 457);
  collarGrad.addColorStop(0, '#9a6b49');
  collarGrad.addColorStop(0.35, '#7c5134');
  collarGrad.addColorStop(1, '#3b2416');
  ctx.fillStyle = collarGrad;
  ctx.beginPath();
  ctx.moveTo(lx - 120, 457);
  ctx.lineTo(lx + 120, 457);
  ctx.lineTo(lx + 98, 520);
  ctx.lineTo(lx - 98, 520);
  ctx.closePath();
  ctx.fill();

  // Cylindrical stone masonry shaft tapering slightly downward
  const towerGrad = ctx.createLinearGradient(lx - 115, 520, lx + 115, 520);
  towerGrad.addColorStop(0, '#a67652');
  towerGrad.addColorStop(0.28, '#8d5e3e');
  towerGrad.addColorStop(0.68, '#5a3a24');
  towerGrad.addColorStop(1, '#321e12');
  ctx.fillStyle = towerGrad;
  ctx.beginPath();
  ctx.moveTo(lx - 96, 520);
  ctx.lineTo(lx + 96, 520);
  ctx.lineTo(lx + 116, 940);
  ctx.lineTo(lx - 116, 940);
  ctx.closePath();
  ctx.fill();

  // Stone block courses & vertical joints
  ctx.strokeStyle = 'rgba(28, 16, 10, 0.35)';
  ctx.lineWidth = 2;
  for (let row = 0; row < 16; row++) {
    const y = 538 + row * 24;
    const halfW = 96 + (row / 16) * 20;
    ctx.beginPath();
    ctx.moveTo(lx - halfW, y);
    ctx.lineTo(lx + halfW, y);
    ctx.stroke();

    const offset = (row % 2) * 18;
    for (let x = -halfW + offset; x < halfW; x += 36) {
      ctx.beginPath();
      ctx.moveTo(lx + x, y);
      ctx.lineTo(lx + x, y + 24);
      ctx.stroke();
    }
  }

  // Arched lighthouse tower window slits
  ctx.fillStyle = '#1e293b';
  [615, 735].forEach((wy) => {
    ctx.beginPath();
    safeRoundRect(ctx, lx - 16, wy, 26, 44, [13, 13, 2, 2]);
    ctx.fill();
  });

  // 5. Lush green coastal pines & foliage along bottom edge
  for (let bx = -20; bx <= size + 20; bx += 22) {
    const distFromTower = Math.abs(bx - lx);
    const baseH = distFromTower < 180 ? 115 : 145 + Math.sin(bx * 0.04) * 32;
    const shade = (bx % 44 === 0) ? '#15803d' : (bx % 3 === 0 ? '#22c55e' : '#166534');
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.arc(bx, size - baseH + 45, 42 + (bx % 17), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#14532d';
  ctx.fillRect(0, size - 78, size, 78);

  // 6. White seagulls flying near lighthouse
  const drawGull = (gx: number, gy: number, s: number) => {
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.moveTo(gx - 20 * s, gy + 5 * s);
    ctx.quadraticCurveTo(gx - 8 * s, gy - 8 * s, gx, gy);
    ctx.quadraticCurveTo(gx + 8 * s, gy - 8 * s, gx + 20 * s, gy + 5 * s);
    ctx.stroke();
  };
  drawGull(760, 290, 1.0);
  drawGull(840, 245, 0.8);
  drawGull(365, 360, 0.9);

  muralTex = new THREE.CanvasTexture(canvas);
  muralTex.colorSpace = THREE.SRGBColorSpace;
  muralTex.anisotropy = 8;
  muralTex.needsUpdate = true;

  muralMat = new THREE.MeshStandardMaterial({
    map: muralTex,
    normalMap: stuccoNormal,
    normalScale: new THREE.Vector2(0.25, 0.25),
    roughness: 0.82,
    metalness: 0.02,
  });
  return muralMat;
}

/**
 * Recreates the iconic Mostaganem Salamandre seafront building:
 * - Multi-story warm ochre apartment block with vertical bays & rooftop water tanks
 * - Full-height painted blue lighthouse mural ("مستغانم بحر العيون") facing +Z (toward approaching runner)
 * - Projecting white & royal-blue ground-floor commercial base + steps + small plaza kiosk
 */
export function createSalamandreMuralBuilding(): THREE.Group {
  if (landmarkProto) {
    return landmarkProto.clone(true);
  }

  const g = new THREE.Group();

  const mainW = 10.4;
  const mainD = 14.0;
  const mainH = 14.8;
  const mainCenterZ = -1.8;

  // 1. Upper ochre residential mass (starts cleanly behind/above commercial base)
  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(mainW, mainH, mainD), mats.ochrePlaster);
  mainBody.position.set(0, mainH / 2, mainCenterZ);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  g.add(mainBody);

  // Roof parapet & decorative stepped gables
  const parapet = new THREE.Mesh(
    new THREE.BoxGeometry(mainW + 0.3, 0.45, mainD + 0.3),
    mats.sandTrim
  );
  parapet.position.set(0, mainH + 0.2, mainCenterZ);
  g.add(parapet);

  // Rooftop blue water tanks & mechanical penthouse (visible like photo)
  const tank1 = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.0, 10), mats.tankBlue);
  tank1.position.set(-2.4, mainH + 0.72, mainCenterZ + 4.4);
  const tank2 = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.95, 10), mats.tankBlue);
  tank2.position.set(-1.1, mainH + 0.7, mainCenterZ + 4.8);
  const roofBox = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.2, 2.8), mats.sandTrim);
  roofBox.position.set(1.6, mainH + 0.7, mainCenterZ + 1.2);
  g.add(tank1, tank2, roofBox);

  // Side street-facing vertical balcony ribs & windows (-X face)
  for (let b = 0; b < 3; b++) {
    const bz = mainCenterZ - 4.2 + b * 4.2;
    const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.55, mainH - 4.4, 0.65), mats.sandTrim);
    pilaster.position.set(-mainW / 2 - 0.18, mainH / 2 + 2.2, bz + 1.8);
    g.add(pilaster);

    for (let fl = 0; fl < 3; fl++) {
      const fy = 6.2 + fl * 3.0;
      const winFrame = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.5, 1.45), mats.darkFrame);
      winFrame.position.set(-mainW / 2 - 0.04, fy, bz);
      const winGlass = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.3, 1.25), mats.darkGlass);
      winGlass.position.set(-mainW / 2 - 0.06, fy, bz);
      const bal = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 1.85), mats.sandTrim);
      bal.position.set(-mainW / 2 - 0.25, fy - 0.78, bz);
      g.add(winFrame, winGlass, bal);
    }
  }

  // 2. Giant painted Lighthouse Mural on +Z gable end wall (facing approaching runner!)
  const muralFrontZ = mainCenterZ + mainD / 2 + 0.05;
  const muralMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(mainW - 0.12, 10.1),
    getLighthouseMuralMaterial()
  );
  muralMesh.position.set(0, 9.7, muralFrontZ);
  g.add(muralMesh);

  // 3. White & Royal-Blue projecting ground-floor commercial base
  const baseH = 4.65;
  const baseW = mainW + 0.45;
  const baseProjZ = 3.2; // Sticks out 3.2m in front of the mural wall
  const baseD = mainD + baseProjZ;
  const baseCenterZ = mainCenterZ + baseProjZ / 2;
  const baseFrontZ = baseCenterZ + baseD / 2;

  const whiteBase = new THREE.Mesh(new THREE.BoxGeometry(baseW, baseH, baseD), mats.whiteBase);
  whiteBase.position.set(0, baseH / 2, baseCenterZ);
  whiteBase.castShadow = true;
  whiteBase.receiveShadow = true;
  g.add(whiteBase);

  // Crisp navy/royal-blue fascia band at top of commercial base
  const topBand = new THREE.Mesh(
    new THREE.BoxGeometry(baseW + 0.24, 0.38, baseD + 0.24),
    mats.roofBandNavy
  );
  topBand.position.set(0, baseH - 0.16, baseCenterZ);
  g.add(topBand);

  // Subtle green planter boxes sitting on the commercial terrace directly under the mural
  const terracePlanter = new THREE.Mesh(
    new THREE.BoxGeometry(baseW - 0.8, 0.45, 0.9),
    mats.foliageGreen
  );
  terracePlanter.position.set(0, baseH + 0.22, muralFrontZ + 0.55);
  g.add(terracePlanter);

  // Front commercial facade (+Z face): upper mezzanine dark windows
  [-3.5, -1.6, 0.4, 2.5].forEach((wx) => {
    const f = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.05, 0.12), mats.darkFrame);
    f.position.set(wx, 3.45, baseFrontZ + 0.02);
    const gl = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.88, 0.14), mats.darkGlass);
    gl.position.set(wx, 3.45, baseFrontZ + 0.03);
    g.add(f, gl);
  });

  // Royal-blue framed main portal & white shutter door on ground floor
  const bluePortal = new THREE.Mesh(new THREE.BoxGeometry(2.45, 2.45, 0.22), mats.royalBlue);
  bluePortal.position.set(-0.6, 1.25, baseFrontZ + 0.06);
  const rollDoor = new THREE.Mesh(new THREE.BoxGeometry(1.72, 1.85, 0.25), mats.rollDoorWhite);
  rollDoor.position.set(-0.6, 1.0, baseFrontZ + 0.08);
  g.add(bluePortal, rollDoor);

  // Left storefront windows & right corner glass shop entrance + steps
  const leftWin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.25, 0.14), mats.darkGlass);
  leftWin.position.set(-3.4, 1.45, baseFrontZ + 0.03);
  const rightShop = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.55, 0.16), mats.darkGlass);
  rightShop.position.set(3.2, 1.32, baseFrontZ + 0.04);
  const stepPlinth = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.32, 0.95), mats.royalBlue);
  stepPlinth.position.set(3.2, 0.16, baseFrontZ + 0.48);
  g.add(leftWin, rightShop, stepPlinth);

  // Street-side storefront (-X face of projecting base)
  [-1.5, 1.5, 4.8].forEach((sz) => {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.25, 1.85), mats.darkGlass);
    sw.position.set(-baseW / 2 - 0.03, 1.45, baseCenterZ + sz);
    g.add(sw);
  });

  // 4. Concrete plaza apron & small white guard/ticket kiosk booth in front (like photo)
  const plazaSlab = new THREE.Mesh(
    new THREE.BoxGeometry(baseW + 0.8, 0.16, 5.2),
    mats.concretePlaza
  );
  plazaSlab.position.set(0.35, 0.1, baseFrontZ + 2.5);
  plazaSlab.receiveShadow = true;
  g.add(plazaSlab);

  const kioskBody = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.35, 2.3), mats.whiteBase);
  kioskBody.position.set(-2.5, 1.2, baseFrontZ + 3.4);
  kioskBody.castShadow = true;
  const kioskWindow = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.05, 2.36), mats.darkGlass);
  kioskWindow.position.set(-2.5, 1.55, baseFrontZ + 3.4);
  const kioskRoof = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.22, 2.8), mats.sandTrim);
  kioskRoof.position.set(-2.5, 2.48, baseFrontZ + 3.4);
  g.add(kioskBody, kioskWindow, kioskRoof);

  landmarkProto = bakeAndMergeGroup(g);
  return landmarkProto.clone(true);
}

/**
 * Monumental coastal welcome plaque ("صلامندر") placed directly before entering
 * the Salamandre corniche.
 */
export function createSalamandreEntryPlaque(): THREE.Group {
  if (entryPlaqueProto) {
    return entryPlaqueProto.clone(true);
  }

  const g = new THREE.Group();

  // 1. Two-tier stepped stone & seafoam-aqua concrete pedestal
  const lowerStep = new THREE.Mesh(
    new THREE.BoxGeometry(5.1, 0.34, 1.7),
    mats.concretePlaza
  );
  lowerStep.position.set(0, 0.17, 0);
  lowerStep.receiveShadow = true;
  lowerStep.castShadow = true;
  g.add(lowerStep);

  const upperStep = new THREE.Mesh(
    new THREE.BoxGeometry(4.65, 0.38, 1.2),
    plaqueAquaMat
  );
  upperStep.position.set(0, 0.53, 0);
  upperStep.castShadow = true;
  upperStep.receiveShadow = true;
  g.add(upperStep);

  // 2. Sculpted white coastal pylons flanking the signboard
  [-2.15, 2.15].forEach((px) => {
    const pillar = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 3.65, 0.68),
      mats.whiteBase
    );
    pillar.position.set(px, 2.52, 0);
    pillar.castShadow = true;
    g.add(pillar);

    const accentCap = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.22, 0.78),
      mats.royalBlue
    );
    accentCap.position.set(px, 4.42, 0);
    g.add(accentCap);
  });

  // 3. Stainless steel plaque frame + high-res "صلامندر" signboard (front + back)
  const boardFrame = new THREE.Mesh(
    new THREE.BoxGeometry(4.15, 2.25, 0.32),
    plaqueFrameMat
  );
  boardFrame.position.set(0, 2.85, 0);
  boardFrame.castShadow = true;
  g.add(boardFrame);

  const plaqueFaceMat = getEntryPlaqueMaterial();
  const frontFace = new THREE.Mesh(new THREE.PlaneGeometry(3.92, 1.98), plaqueFaceMat);
  frontFace.position.set(0, 2.85, 0.17);
  g.add(frontFace);

  const backFace = new THREE.Mesh(new THREE.PlaneGeometry(3.92, 1.98), plaqueFaceMat);
  backFace.position.set(0, 2.85, -0.17);
  backFace.rotation.y = Math.PI;
  g.add(backFace);

  // 4. Curved coastal wave crown & warm-white architectural uplight bar
  const topCrown = new THREE.Mesh(
    new THREE.BoxGeometry(4.85, 0.24, 0.54),
    mats.royalBlue
  );
  topCrown.position.set(0, 4.18, 0);
  g.add(topCrown);

  const ledStrip = new THREE.Mesh(
    new THREE.BoxGeometry(3.85, 0.08, 0.14),
    plaqueGlowMat
  );
  ledStrip.position.set(0, 4.02, 0.24);
  g.add(ledStrip);

  const lowerWashStrip = new THREE.Mesh(
    new THREE.BoxGeometry(3.85, 0.08, 0.14),
    plaqueGlowMat
  );
  lowerWashStrip.position.set(0, 1.66, 0.24);
  g.add(lowerWashStrip);

  // Decorative coastal planter boxes flanking the plinth
  [-2.1, 2.1].forEach((bx) => {
    const bush = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.45, 1),
      mats.foliageGreen
    );
    bush.scale.set(1.1, 0.75, 0.9);
    bush.position.set(bx, 0.85, 0.58);
    g.add(bush);
  });

  entryPlaqueProto = bakeAndMergeGroup(g);
  return entryPlaqueProto.clone(true);
}

export function disposeSalamandreLandmarkCache() {
  const disposeGroup = (grp: THREE.Group | null) => {
    if (!grp) return;
    grp.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).geometry.dispose();
      }
    });
  };

  disposeGroup(landmarkProto);
  landmarkProto = null;
  disposeGroup(entryPlaqueProto);
  entryPlaqueProto = null;

  if (muralMat) {
    muralMat.dispose();
    muralMat = null;
  }
  if (muralTex) {
    muralTex.dispose();
    muralTex = null;
  }
  if (entryPlaqueMat) {
    entryPlaqueMat.dispose();
    entryPlaqueMat = null;
  }
  if (entryPlaqueTex) {
    entryPlaqueTex.dispose();
    entryPlaqueTex = null;
  }
}
