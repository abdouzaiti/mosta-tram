import * as THREE from 'three';
import { bakeAndMergeGroup } from './BuildingGenerator';
import { createParkedMoto } from './MotoModel';
import { textureLibrary } from './ProceduralTextures';

const stuccoNormal = textureLibrary.getStuccoNormalMap();
const wallNormalScale = new THREE.Vector2(0.45, 0.45);

let cachedEverestLogo: HTMLImageElement | null = null;
let everestPreloadPromise: Promise<void> | null = null;

export function preloadEverestAssets(): Promise<void> {
  if (cachedEverestLogo) return Promise.resolve();
  if (everestPreloadPromise) return everestPreloadPromise;

  everestPreloadPromise = new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      cachedEverestLogo = img;
      resolve();
    };
    img.onerror = () => resolve();
    img.src = '/everest.png';
  });

  return everestPreloadPromise;
}

const mats = {
  whiteTrim: new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.72 }),
  darkIron: new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.42,
    metalness: 0.72,
  }),
  darkRecess: new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.92 }),
  acBody: new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.48 }),
  acPipe: new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.6 }),
  leafDark: new THREE.MeshStandardMaterial({ color: 0x1f4722, roughness: 0.8 }),
  leafLight: new THREE.MeshStandardMaterial({ color: 0x316634, roughness: 0.76 }),
  woodBark: new THREE.MeshStandardMaterial({ color: 0x4b3828, roughness: 0.94 }),
  courtyardFloor: new THREE.MeshStandardMaterial({ color: 0xcfc4b4, roughness: 0.9 }),
  sconceGlow: new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xfef08a,
    emissiveIntensity: 2.2,
  }),
  crateBlack: new THREE.MeshStandardMaterial({ color: 0x26292e, roughness: 0.88 }),
};

let plasterTex: THREE.CanvasTexture | null = null;
let plasterMat: THREE.MeshStandardMaterial | null = null;
let honeyStoneTex: THREE.CanvasTexture | null = null;
let honeyStoneMat: THREE.MeshStandardMaterial | null = null;
let grilleWindowTex: THREE.CanvasTexture | null = null;
let grilleWindowMat: THREE.MeshStandardMaterial | null = null;
let claustraTex: THREE.CanvasTexture | null = null;
let claustraMat: THREE.MeshStandardMaterial | null = null;
let bannerTex: THREE.CanvasTexture | null = null;
let bannerMat: THREE.MeshStandardMaterial | null = null;
let plaqueTex: THREE.CanvasTexture | null = null;
let plaqueMat: THREE.MeshStandardMaterial | null = null;
let everestProto: THREE.Group | null = null;

function getPlasterMaterial(): THREE.MeshStandardMaterial {
  if (plasterMat) return plasterMat;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#cfc0a5');
  grad.addColorStop(0.28, '#ddcbb0');
  grad.addColorStop(1, '#e6d6bc');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1600; i++) {
    const x = (i * 197) % size;
    const y = (i * 311) % size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(130, 100, 65, 0.045)' : 'rgba(255, 250, 240, 0.04)';
    ctx.fillRect(x, y, 4, 4);
  }

  plasterTex = new THREE.CanvasTexture(canvas);
  plasterTex.colorSpace = THREE.SRGBColorSpace;
  plasterTex.wrapS = THREE.RepeatWrapping;
  plasterTex.wrapT = THREE.RepeatWrapping;

  plasterMat = new THREE.MeshStandardMaterial({
    map: plasterTex,
    normalMap: stuccoNormal,
    normalScale: wallNormalScale,
    roughness: 0.88,
  });
  return plasterMat;
}

function getHoneyStoneMaterial(): THREE.MeshStandardMaterial {
  if (honeyStoneMat) return honeyStoneMat;

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Cream-sand mortar background
  ctx.fillStyle = '#c8b8a2';
  ctx.fillRect(0, 0, size, size);

  const stonePalette = ['#c79b6b', '#b88858', '#d6b183', '#a67b50', '#cfb089', '#996f48'];
  const rows = 10;
  const rowH = size / rows;
  const hash = (a: number, b: number) => {
    const n = Math.sin(a * 91.7 + b * 241.3) * 43758.5453;
    return n - Math.floor(n);
  };

  for (let r = 0; r < rows; r++) {
    let x = -(r % 2) * 32;
    let col = 0;
    while (x < size + 40) {
      const w = 48 + Math.floor(hash(col, r) * 36);
      const pad = 3;
      ctx.fillStyle = stonePalette[Math.floor(hash(col * 3, r * 7) * stonePalette.length)];
      ctx.fillRect(x + pad, r * rowH + pad, w - pad * 2, rowH - pad * 2);

      // Subtle beveled top highlight & bottom shadow
      ctx.fillStyle = 'rgba(255, 244, 224, 0.16)';
      ctx.fillRect(x + pad, r * rowH + pad, w - pad * 2, 4);
      ctx.fillStyle = 'rgba(65, 42, 22, 0.18)';
      ctx.fillRect(x + pad, (r + 1) * rowH - pad - 4, w - pad * 2, 4);

      x += w;
      col++;
    }
  }

  honeyStoneTex = new THREE.CanvasTexture(canvas);
  honeyStoneTex.colorSpace = THREE.SRGBColorSpace;
  honeyStoneTex.wrapS = THREE.RepeatWrapping;
  honeyStoneTex.wrapT = THREE.RepeatWrapping;

  honeyStoneMat = new THREE.MeshStandardMaterial({
    map: honeyStoneTex,
    roughness: 0.88,
  });
  return honeyStoneMat;
}

function getGrilleWindowMaterial(): THREE.MeshStandardMaterial {
  if (grilleWindowMat) return grilleWindowMat;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Dark bronze-tinted interior glass reflection
  const glassGrad = ctx.createLinearGradient(0, 0, size, size);
  glassGrad.addColorStop(0, '#2e2b25');
  glassGrad.addColorStop(0.5, '#423c31');
  glassGrad.addColorStop(1, '#201e1a');
  ctx.fillStyle = glassGrad;
  ctx.fillRect(0, 0, size, size);

  // Subtle window mullions behind grille
  ctx.fillStyle = '#5c4e3c';
  ctx.fillRect(size * 0.48, 0, 8, size);
  ctx.fillRect(0, size * 0.48, size, 8);

  // Ornate wrought-iron security grille (vertical bars + diamond lattice)
  ctx.strokeStyle = '#14181f';
  ctx.lineWidth = 6;
  for (let x = 28; x < size; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size);
    ctx.stroke();
  }
  for (let y = 32; y < size; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }
  ctx.lineWidth = 4;
  for (let offset = -size; offset < size * 2; offset += 64) {
    ctx.beginPath();
    ctx.moveTo(offset, 0);
    ctx.lineTo(offset + size, size);
    ctx.moveTo(offset, size);
    ctx.lineTo(offset + size, 0);
    ctx.stroke();
  }

  grilleWindowTex = new THREE.CanvasTexture(canvas);
  grilleWindowTex.colorSpace = THREE.SRGBColorSpace;

  grilleWindowMat = new THREE.MeshStandardMaterial({
    map: grilleWindowTex,
    roughness: 0.28,
    metalness: 0.35,
  });
  return grilleWindowMat;
}

function getClaustraMaterial(): THREE.MeshStandardMaterial {
  if (claustraMat) return claustraMat;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1f2329';
  ctx.fillRect(0, 0, size, size);

  const cellsX = 6;
  const cellsY = 2;
  const cw = size / cellsX;
  const ch = size / cellsY;
  ctx.strokeStyle = '#d4c1a7';
  ctx.lineWidth = 6;

  for (let r = 0; r < cellsY; r++) {
    for (let c = 0; c < cellsX; c++) {
      const cx = (c + 0.5) * cw;
      const cy = (r + 0.5) * ch;
      ctx.strokeRect(c * cw + 3, r * ch + 3, cw - 6, ch - 6);
      ctx.beginPath();
      ctx.arc(cx, cy, Math.min(cw, ch) * 0.28, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(c * cw + 6, r * ch + 6);
      ctx.lineTo((c + 1) * cw - 6, (r + 1) * ch - 6);
      ctx.moveTo((c + 1) * cw - 6, r * ch + 6);
      ctx.lineTo(c * cw + 6, (r + 1) * ch - 6);
      ctx.stroke();
    }
  }

  claustraTex = new THREE.CanvasTexture(canvas);
  claustraTex.colorSpace = THREE.SRGBColorSpace;
  claustraTex.wrapS = THREE.RepeatWrapping;
  claustraTex.wrapT = THREE.ClampToEdgeWrapping;
  claustraTex.repeat.set(2, 1);

  claustraMat = new THREE.MeshStandardMaterial({
    map: claustraTex,
    roughness: 0.85,
  });
  return claustraMat;
}

function getEverestBannerMaterial(): THREE.MeshStandardMaterial {
  if (bannerMat) return bannerMat;

  const w = 1024;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Royal cobalt blue sign board matching image_bb333e09.png
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#163f86');
  bg.addColorStop(0.5, '#1e50a6');
  bg.addColorStop(1, '#143979');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle top/bottom frame rim
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  // Left text: EVEREST + COACHING AND UPSKILLING
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'right';
  ctx.font = '800 68px "Plus Jakarta Sans", "Arial", sans-serif';
  ctx.fillText('EVEREST', w * 0.405, 118);

  ctx.fillStyle = '#dbeafe';
  ctx.font = '700 22px "Plus Jakarta Sans", "Arial", sans-serif';
  ctx.fillText('COACHING AND UPSKILLING', w * 0.405, 154);

  // Right text: ACADEMY + Arabic tagline
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.font = '800 68px "Plus Jakarta Sans", "Arial", sans-serif';
  ctx.fillText('ACADEMY', w * 0.595, 118);

  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#dbeafe';
  ctx.font = 'bold 24px "Geeza Pro", "Tahoma", "Arial", sans-serif';
  ctx.fillText('مؤسسة تعليم اللغات والتدريب وتطوير المهارات', w * 0.96, 155);
  ctx.restore();

  // Center circular white badge with /everest.png logo
  const cx = w * 0.5;
  const cy = 104;
  const badgeR = 76;

  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, cy, badgeR, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#93c5fd';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, badgeR - 4, 0, Math.PI * 2);
  ctx.clip();

  if (cachedEverestLogo && cachedEverestLogo.width > 0) {
    const imgSize = badgeR * 1.66;
    const aspect = cachedEverestLogo.width / cachedEverestLogo.height;
    const drawW = aspect >= 1 ? imgSize : imgSize * aspect;
    const drawH = aspect >= 1 ? imgSize / aspect : imgSize;
    ctx.drawImage(cachedEverestLogo, cx - drawW / 2, cy - drawH / 2 + 2, drawW, drawH);
  } else {
    ctx.fillStyle = '#0f2f5f';
    ctx.beginPath();
    ctx.moveTo(cx - 35, cy + 30);
    ctx.lineTo(cx, cy - 35);
    ctx.lineTo(cx + 35, cy + 30);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Bottom contact strip
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.fillRect(36, 198, w - 72, 2);

  ctx.fillStyle = '#eff6ff';
  ctx.textAlign = 'center';
  ctx.font = '600 20px "Plus Jakarta Sans", "Arial", sans-serif';
  ctx.fillText('05 59 39 12 17   •   everest-academy-dz   •   everest.academy.dz', w * 0.5, 232);

  bannerTex = new THREE.CanvasTexture(canvas);
  bannerTex.colorSpace = THREE.SRGBColorSpace;
  bannerTex.anisotropy = 8;

  bannerMat = new THREE.MeshStandardMaterial({
    map: bannerTex,
    roughness: 0.32,
  });
  return bannerMat;
}

function getPillarPlaqueMaterial(): THREE.MeshStandardMaterial {
  if (plaqueMat) return plaqueMat;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#132a4f';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = '#93c5fd';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, size - 16, size - 16);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = '800 32px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Everest Academy', size / 2, 74);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('08:00 / 20:00', size / 2, 134);
  ctx.fillText('05 59 39 12 17', size / 2, 188);

  plaqueTex = new THREE.CanvasTexture(canvas);
  plaqueTex.colorSpace = THREE.SRGBColorSpace;
  plaqueMat = new THREE.MeshStandardMaterial({ map: plaqueTex, roughness: 0.35 });
  return plaqueMat;
}

function createTexturedBox(
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  tileScale = 0.25
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, d);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const norm = geo.attributes.normal as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const u = uv.getX(i);
    const v = uv.getY(i);
    if (nx > 0.5) uv.setXY(i, u * d * tileScale, v * h * tileScale);
    else if (ny > 0.5) uv.setXY(i, u * w * tileScale, v * d * tileScale);
    else uv.setXY(i, u * w * tileScale, v * h * tileScale);
  }
  uv.needsUpdate = true;
  return new THREE.Mesh(geo, mat);
}

function addFramedWindow(
  group: THREE.Group,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  winMat: THREE.Material
) {
  const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, h + 0.18, 0.16), mats.whiteTrim);
  frame.position.set(x, y, z + 0.02);
  const pane = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.18), winMat);
  pane.position.set(x, y, z + 0.04);
  group.add(frame, pane);
}

/**
 * Builds the Everest Academy building faithful to image_bb333e09.png with /everest.png logo.
 * Local front faces +Z (rotate -Math.PI/2 for right-side +X placement).
 * Total width = 14.4m, main body depth = 7.2m (z = -3.6..+3.6), courtyard wall at z = +5.1m.
 */
export function createEverestAcademyBuilding(): THREE.Group {
  if (everestProto) {
    const instance = everestProto.clone(true);
    const moto = createParkedMoto();
    moto.position.set(2.45, 0.16, 6.25);
    moto.rotation.y = Math.PI * 0.42;
    instance.add(moto);
    return instance;
  }

  const wallMat = getPlasterMaterial();
  const stoneMat = getHoneyStoneMaterial();
  const winMat = getGrilleWindowMaterial();
  const latticeMat = getClaustraMaterial();
  const logoBannerMat = getEverestBannerMaterial();
  const infoPlaqueMat = getPillarPlaqueMaterial();

  const b = new THREE.Group();

  // 1. Upper Plaster Story (y = 3.7..9.1m, z = -3.6..+3.6)
  const upperMass = createTexturedBox(14.4, 5.4, 7.2, wallMat, 0.18);
  upperMass.position.set(0, 6.4, 0);
  upperMass.castShadow = true;
  upperMass.receiveShadow = true;
  b.add(upperMass);

  // Subtle horizontal cornice ridge & thin top parapet rim
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(14.55, 0.14, 7.32), mats.whiteTrim);
  cornice.position.set(0, 9.12, 0);
  b.add(cornice);

  // 3 Rooftop Decorative Claustra Lattice Screens
  [
    [-4.35, 3.3],
    [-0.55, 2.0],
    [3.8, 4.4],
  ].forEach(([cx, cw]) => {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(cw + 0.14, 0.72, 0.14), mats.whiteTrim);
    frame.position.set(cx, 8.38, 3.58);
    const screen = new THREE.Mesh(new THREE.BoxGeometry(cw, 0.58, 0.16), latticeMat);
    screen.position.set(cx, 8.38, 3.59);
    b.add(frame, screen);
  });

  // 4 Upper Floor Windows with White Trim & Wrought-Iron Grilles
  [-4.4, -1.45, 1.5, 4.45].forEach((wx) => {
    addFramedWindow(b, wx, 6.15, 3.6, 1.85, 1.62, winMat);
  });

  // 2. Ground Floor Rusticated Honey-Sandstone Wall (y = 0..3.7m)
  const groundMass = createTexturedBox(14.4, 3.7, 7.2, stoneMat, 0.25);
  groundMass.position.set(0, 1.85, 0);
  groundMass.castShadow = true;
  groundMass.receiveShadow = true;
  b.add(groundMass);

  // 3 Ground-floor windows + center-left entrance doorway
  addFramedWindow(b, -4.3, 2.3, 3.6, 1.95, 1.5, winMat);
  addFramedWindow(b, 1.45, 2.3, 3.6, 1.9, 1.48, winMat);
  addFramedWindow(b, 4.35, 2.3, 3.6, 1.9, 1.48, winMat);

  // Entrance Doorway & Black Iron Security Gate
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.05, 3.15, 0.18), mats.whiteTrim);
  doorFrame.position.set(-1.1, 1.58, 3.58);
  const doorOpening = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.95, 0.22), mats.darkRecess);
  doorOpening.position.set(-1.1, 1.5, 3.59);
  b.add(doorFrame, doorOpening);

  for (let gx = -0.6; gx <= 0.6; gx += 0.3) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.55, 0.04), mats.darkIron);
    bar.position.set(-1.1 + gx, 1.35, 3.72);
    b.add(bar);
  }

  // 3. Royal-Blue "EVEREST ACADEMY" Sign Board with /everest.png logo
  const signFrame = new THREE.Mesh(new THREE.BoxGeometry(4.95, 1.24, 0.14), mats.darkIron);
  signFrame.position.set(-0.55, 4.24, 3.67);
  signFrame.castShadow = true;
  const signFace = new THREE.Mesh(new THREE.BoxGeometry(4.82, 1.14, 0.16), logoBannerMat);
  signFace.position.set(-0.55, 4.24, 3.68);
  b.add(signFrame, signFace);

  // 4. Two Exterior AC Condenser Units & Pipe Lines
  [
    [-3.75, 4.18],
    [3.85, 7.22],
  ].forEach(([ax, ay], idx) => {
    const ac = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.62, 0.38), mats.acBody);
    ac.position.set(ax, ay, 3.8);
    ac.castShadow = true;
    const fan = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.4, 12),
      mats.darkRecess
    );
    fan.rotation.x = Math.PI / 2;
    fan.position.set(ax - 0.15, ay, 3.81);
    b.add(ac, fan);

    if (idx === 1) {
      const pipe = new THREE.Mesh(new THREE.BoxGeometry(0.06, 3.3, 0.06), mats.acPipe);
      pipe.position.set(ax - 0.58, ay - 1.5, 3.66);
      b.add(pipe);
    } else {
      const pipe = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.35, 0.05), mats.acPipe);
      pipe.position.set(ax + 0.72, ay - 0.6, 3.66);
      pipe.rotation.z = 0.62;
      b.add(pipe);
    }
  });

  // 5. Front Courtyard Paved Terrace, Honey-Sandstone Wall & Twin White-Capped Gate Pillars
  const yardFloor = new THREE.Mesh(new THREE.BoxGeometry(14.4, 0.12, 1.65), mats.courtyardFloor);
  yardFloor.position.set(0, 0.06, 4.35);
  yardFloor.receiveShadow = true;
  b.add(yardFloor);

  // Left Wall (-7.2..-2.15) & Right Wall (0.05..+7.2)
  [
    [-4.68, 5.05],
    [3.62, 7.15],
  ].forEach(([wx, ww]) => {
    const wall = createTexturedBox(ww, 1.24, 0.42, stoneMat, 0.32);
    wall.position.set(wx, 0.62, 5.05);
    wall.castShadow = true;
    wall.receiveShadow = true;
    b.add(wall);

    const coping = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.08, 0.1, 0.5), mats.whiteTrim);
    coping.position.set(wx, 1.28, 5.05);
    b.add(coping);

    // Iron fence bars along top of stone courtyard wall
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(ww, 0.05, 0.05), mats.darkIron);
    topRail.position.set(wx, 1.98, 5.05);
    b.add(topRail);

    const bars = Math.floor(ww / 0.32);
    for (let k = 0; k <= bars; k++) {
      const bx = wx - ww * 0.5 + k * (ww / bars);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.68, 0.04), mats.darkIron);
      bar.position.set(bx, 1.64, 5.05);
      b.add(bar);
    }
  });

  // Twin Stucco-Trimmed Stone Gate Pillars with White Pyramidal Caps
  [-2.05, -0.05].forEach((px, pIdx) => {
    const pillar = createTexturedBox(0.68, 2.02, 0.64, stoneMat, 0.34);
    pillar.position.set(px, 1.01, 5.05);
    pillar.castShadow = true;
    b.add(pillar);

    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.12, 0.72), mats.whiteTrim);
    neck.position.set(px, 2.05, 5.05);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.34, 4), mats.whiteTrim);
    cap.rotation.y = Math.PI / 4;
    cap.position.set(px, 2.28, 5.05);
    b.add(neck, cap);

    if (pIdx === 1) {
      const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.06), infoPlaqueMat);
      plaque.position.set(px + 0.12, 1.48, 5.38);
      const sconce = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), mats.sconceGlow);
      sconce.position.set(px + 0.85, 1.02, 5.3);
      b.add(plaque, sconce);
    }
  });

  // Small dark crate planter sitting at left pillar base
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.44, 0.48), mats.crateBlack);
  crate.position.set(-2.72, 0.22, 5.45);
  b.add(crate);

  // 6. Courtyard Lush Greenery (tall evergreen on left + cascading hedge on right wall)
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 1.8, 6), mats.woodBark);
  trunk.position.set(-5.6, 1.4, 4.45);
  b.add(trunk);

  [
    [-5.7, 2.5, 4.65, 1.35, 1.25, 1.15, mats.leafDark],
    [-5.3, 3.25, 4.5, 1.15, 1.15, 1.05, mats.leafLight],
    [-6.1, 2.1, 4.85, 0.95, 0.9, 0.88, mats.leafLight],
    [2.3, 1.75, 4.88, 1.55, 0.72, 0.75, mats.leafDark],
    [4.4, 1.82, 4.86, 1.65, 0.76, 0.78, mats.leafLight],
    [5.8, 1.68, 4.9, 1.15, 0.65, 0.72, mats.leafDark],
  ].forEach(([gx, gy, gz, sx, sy, sz, mat]) => {
    const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), mat as THREE.Material);
    bush.scale.set(sx as number, sy as number, sz as number);
    bush.position.set(gx as number, gy as number, gz as number);
    bush.castShadow = true;
    b.add(bush);
  });

  everestProto = bakeAndMergeGroup(b);
  const instance = everestProto.clone(true);
  const moto = createParkedMoto();
  moto.position.set(2.45, 0.16, 6.25);
  moto.rotation.y = Math.PI * 0.42;
  instance.add(moto);
  return instance;
}

export function disposeEverestLandmarkCache() {
  if (everestProto) {
    everestProto.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).geometry.dispose();
      }
    });
    everestProto = null;
  }
  const disposeTexMat = (
    tex: THREE.CanvasTexture | null,
    mat: THREE.MeshStandardMaterial | null
  ) => {
    mat?.dispose();
    tex?.dispose();
  };
  disposeTexMat(plasterTex, plasterMat);
  plasterTex = null;
  plasterMat = null;
  disposeTexMat(honeyStoneTex, honeyStoneMat);
  honeyStoneTex = null;
  honeyStoneMat = null;
  disposeTexMat(grilleWindowTex, grilleWindowMat);
  grilleWindowTex = null;
  grilleWindowMat = null;
  disposeTexMat(claustraTex, claustraMat);
  claustraTex = null;
  claustraMat = null;
  disposeTexMat(bannerTex, bannerMat);
  bannerTex = null;
  bannerMat = null;
  disposeTexMat(plaqueTex, plaqueMat);
  plaqueTex = null;
  plaqueMat = null;
}
