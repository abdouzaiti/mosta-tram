import * as THREE from 'three';
import { SEGMENT_LENGTH } from '../game/GameState';
import { bakeAndMergeGroup } from './BuildingGenerator';

let fieldstoneTex: THREE.CanvasTexture | null = null;
let greenTileTex: THREE.CanvasTexture | null = null;
let fieldstoneMat: THREE.MeshStandardMaterial | null = null;
let greenTileMat: THREE.MeshStandardMaterial | null = null;

const whitewashMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.84 });
const creamPlasterMat = new THREE.MeshStandardMaterial({ color: 0xeadfce, roughness: 0.8 });
const sandstoneTrimMat = new THREE.MeshStandardMaterial({ color: 0xd4b996, roughness: 0.85 });
const pergolaWoodMat = new THREE.MeshStandardMaterial({ color: 0xc2986b, roughness: 0.82 });
const finBlueMat = new THREE.MeshStandardMaterial({
  color: 0x0284c7,
  roughness: 0.45,
  metalness: 0.2,
});
const finOrangeMat = new THREE.MeshStandardMaterial({
  color: 0xeb8b54,
  roughness: 0.48,
  metalness: 0.15,
});
const poleSilverMat = new THREE.MeshStandardMaterial({
  color: 0xdbe2ea,
  roughness: 0.25,
  metalness: 0.85,
});
const darkIronMat = new THREE.MeshStandardMaterial({
  color: 0x1e293b,
  roughness: 0.45,
  metalness: 0.72,
});
const trailStoneMat = new THREE.MeshStandardMaterial({ color: 0xc8bfa8, roughness: 0.92 });
const lampGlowMat = new THREE.MeshStandardMaterial({
  color: 0xfffbeb,
  emissive: 0xfde68a,
  emissiveIntensity: 1.8,
});

// Forest pine materials
const pineBarkMat = new THREE.MeshStandardMaterial({ color: 0x4b3626, roughness: 0.94 });
const pineDarkMat = new THREE.MeshStandardMaterial({ color: 0x1d4723, roughness: 0.84 });
const pineMidMat = new THREE.MeshStandardMaterial({ color: 0x2a5c2f, roughness: 0.8 });
const pineLightMat = new THREE.MeshStandardMaterial({ color: 0x3b733e, roughness: 0.76 });

let portailleProto: THREE.Group | null = null;
let forestWallProto: THREE.Group | null = null;
const pineProtos = new Map<number, THREE.Group>();

function getFieldstoneMaterial(): THREE.MeshStandardMaterial {
  if (fieldstoneMat) return fieldstoneMat;

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Warm recessed mortar bed
  ctx.fillStyle = '#5c4b3c';
  ctx.fillRect(0, 0, size, size);

  const stonePalette = [
    '#a35334', // rust terracotta
    '#b8653d', // warm brick ochre
    '#c69862', // golden sandstone
    '#8c5b3c', // chestnut sienna
    '#746a5e', // weathered slate taupe
    '#b89f7c', // pale buff limestone
    '#664937', // deep umber
    '#d2ae7a', // sunlit ochre
  ];

  // Irregular multi-row rubble / opus incertum stone layout (seamless tileable)
  const cols = 10;
  const rows = 12;
  const cellW = size / cols;
  const cellH = size / rows;

  const hash = (a: number, b: number) => {
    const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return n - Math.floor(n);
  };

  for (let r = -1; r <= rows; r++) {
    const rowShift = (r % 2) * (cellW * 0.45);
    for (let c = -1; c <= cols; c++) {
      const hr = ((r % rows) + rows) % rows;
      const hc = ((c % cols) + cols) % cols;
      const jx = (hash(hc, hr) - 0.5) * cellW * 0.24;
      const jy = (hash(hr, hc + 19) - 0.5) * cellH * 0.24;
      const cx = c * cellW + cellW * 0.5 + rowShift + jx;
      const cy = r * cellH + cellH * 0.5 + jy;
      const rw = cellW * (0.4 + hash(hc + 7, hr + 3) * 0.14);
      const rh = cellH * (0.38 + hash(hc + 13, hr + 11) * 0.14);

      const colorIdx = Math.floor(hash(hc * 3, hr * 5) * stonePalette.length);
      ctx.fillStyle = stonePalette[colorIdx];

      // Draw slightly irregular 6-vertex stone polygon
      ctx.beginPath();
      const verts = 6;
      for (let v = 0; v < verts; v++) {
        const ang = (v / verts) * Math.PI * 2 + 0.35;
        const wobble = 0.85 + hash(hc + v * 7, hr + v * 11) * 0.28;
        const px = cx + Math.cos(ang) * rw * wobble;
        const py = cy + Math.sin(ang) * rh * wobble;
        if (v === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();

      // Cream/dark mortar edge highlight
      ctx.strokeStyle = 'rgba(232, 220, 200, 0.38)';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }
  }

  fieldstoneTex = new THREE.CanvasTexture(canvas);
  fieldstoneTex.colorSpace = THREE.SRGBColorSpace;
  fieldstoneTex.wrapS = THREE.RepeatWrapping;
  fieldstoneTex.wrapT = THREE.RepeatWrapping;
  fieldstoneTex.needsUpdate = true;

  fieldstoneMat = new THREE.MeshStandardMaterial({
    map: fieldstoneTex,
    roughness: 0.9,
  });
  return fieldstoneMat;
}

function getGreenTileMaterial(): THREE.MeshStandardMaterial {
  if (greenTileMat) return greenTileMat;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#18331d';
  ctx.fillRect(0, 0, size, size);

  const cols = 12;
  const rows = 8;
  const cw = size / cols;
  const ch = size / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const grad = ctx.createLinearGradient(c * cw, 0, (c + 1) * cw, 0);
      grad.addColorStop(0, '#102414');
      grad.addColorStop(0.45, '#2b5933');
      grad.addColorStop(0.7, '#3c7344');
      grad.addColorStop(1, '#122916');
      ctx.fillStyle = grad;
      ctx.fillRect(c * cw + 1, r * ch + 1, cw - 2, ch - 3);

      ctx.fillStyle = 'rgba(10, 20, 12, 0.55)';
      ctx.fillRect(c * cw, (r + 1) * ch - 3, cw, 3);
    }
  }

  greenTileTex = new THREE.CanvasTexture(canvas);
  greenTileTex.colorSpace = THREE.SRGBColorSpace;
  greenTileTex.wrapS = THREE.RepeatWrapping;
  greenTileTex.wrapT = THREE.RepeatWrapping;
  greenTileTex.repeat.set(3, 2);
  greenTileTex.needsUpdate = true;

  greenTileMat = new THREE.MeshStandardMaterial({
    map: greenTileTex,
    roughness: 0.42,
    metalness: 0.08,
  });
  return greenTileMat;
}

function createStoneBox(
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  tileScale = 0.24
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
    if (nx > 0.5) {
      uv.setXY(i, u * d * tileScale, v * h * tileScale);
    } else if (ny > 0.5) {
      uv.setXY(i, u * w * tileScale, v * d * tileScale);
    } else {
      uv.setXY(i, u * w * tileScale, v * h * tileScale);
    }
  }
  uv.needsUpdate = true;
  return new THREE.Mesh(geo, mat);
}

/**
 * Builds a hollow Moorish horseshoe arch wall block using Shape + ExtrudeGeometry.
 */
function createHorseshoeArchWall(
  wallW: number,
  wallH: number,
  depth: number,
  archRadius: number,
  archCenterY: number,
  baseY: number,
  stoneMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();

  const halfW = wallW * 0.5;
  const outer = new THREE.Shape();
  outer.moveTo(-halfW, baseY);
  outer.lineTo(halfW, baseY);
  outer.lineTo(halfW, baseY + wallH);
  outer.lineTo(-halfW, baseY + wallH);
  outer.closePath();

  // Authentic horseshoe arch profile (widens above spring line, narrows gently at impost)
  const hole = new THREE.Path();
  const springY = baseY + 0.45;
  const startAng = -0.28; // below horizontal equator -> horseshoe inward curve
  const endAng = Math.PI + 0.28;
  const springHalfW = Math.cos(startAng) * archRadius;
  hole.moveTo(-springHalfW, baseY - 0.05);
  hole.lineTo(-springHalfW, springY);
  hole.absarc(0, archCenterY, archRadius, endAng, startAng, true);
  hole.lineTo(springHalfW, baseY - 0.05);
  hole.closePath();
  outer.holes.push(hole);

  const extGeo = new THREE.ExtrudeGeometry(outer, {
    depth,
    bevelEnabled: false,
    curveSegments: 22,
  });
  extGeo.translate(0, 0, -depth * 0.5);
  const uv = extGeo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * 0.24, uv.getY(i) * 0.24);
  }
  uv.needsUpdate = true;

  const wallMesh = new THREE.Mesh(extGeo, stoneMat);
  wallMesh.castShadow = true;
  wallMesh.receiveShadow = true;
  g.add(wallMesh);

  // Smooth cream-plastered horseshoe intrados barrel + front/back arch rim
  const innerRingShape = new THREE.Shape();
  innerRingShape.absarc(0, archCenterY, archRadius + 0.34, startAng, endAng, false);
  const rightRimX = Math.cos(startAng) * (archRadius + 0.34);
  const leftRimX = -rightRimX;
  innerRingShape.lineTo(leftRimX, baseY);
  innerRingShape.lineTo(-springHalfW, baseY);
  innerRingShape.absarc(0, archCenterY, archRadius, endAng, startAng, true);
  innerRingShape.lineTo(springHalfW, baseY);
  innerRingShape.lineTo(rightRimX, baseY);
  innerRingShape.closePath();

  const rimGeo = new THREE.ExtrudeGeometry(innerRingShape, {
    depth: depth + 0.14,
    bevelEnabled: false,
    curveSegments: 22,
  });
  rimGeo.translate(0, 0, -(depth + 0.14) * 0.5);
  const rimMesh = new THREE.Mesh(rimGeo, creamPlasterMat);
  rimMesh.castShadow = true;
  rimMesh.receiveShadow = true;
  g.add(rimMesh);

  return g;
}

function addSmallArchedNiche(
  group: THREE.Group,
  x: number,
  y: number,
  z: number,
  w = 0.55,
  h = 0.9,
  rotY = 0
) {
  const niche = new THREE.Group();
  niche.position.set(x, y, z);
  niche.rotation.y = rotY;

  const rim = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.16), whitewashMat);
  const topCap = new THREE.Mesh(
    new THREE.CylinderGeometry(w * 0.5, w * 0.5, 0.16, 10),
    whitewashMat
  );
  topCap.rotation.x = Math.PI / 2;
  topCap.position.y = h * 0.5;

  const recess = new THREE.Mesh(new THREE.BoxGeometry(w * 0.56, h * 0.72, 0.18), darkIronMat);
  recess.position.y = -0.04;
  niche.add(rim, topCap, recess);
  group.add(niche);
}

/**
 * Monumental Mostaganem Kharouba Forest Gateway ("Portaille") built after image_dff836f8.png.
 * Local orientation: Front faces +Z (rotate +Math.PI/2 when placed on -X forest border).
 */
export function createKharoubaPortaille(): THREE.Group {
  if (portailleProto) return portailleProto.clone(true);

  const stoneMat = getFieldstoneMaterial();
  const roofMat = getGreenTileMaterial();
  const gate = new THREE.Group();

  // 1. Twin Whitewashed Plinth Bases + Triple Short Stone Columns + Impost Caps (y = 0..1.65)
  [-3.65, 3.65].forEach((px) => {
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.42, 3.45), whitewashMat);
    plinth.position.set(px, 0.21, 0);
    plinth.receiveShadow = true;
    gate.add(plinth);

    const subPlinth = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.22, 3.05), sandstoneTrimMat);
    subPlinth.position.set(px, 0.53, 0);
    gate.add(subPlinth);

    // 3 short stone shafts side-by-side supporting the impost
    [-0.68, 0, 0.68].forEach((cx) => {
      [-0.75, 0.75].forEach((cz) => {
        const col = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.26, 0.88, 10),
          sandstoneTrimMat
        );
        col.position.set(px + cx, 1.06, cz);
        col.castShadow = true;
        gate.add(col);
      });
    });

    const impost = new THREE.Mesh(new THREE.BoxGeometry(2.95, 0.26, 3.35), sandstoneTrimMat);
    impost.position.set(px, 1.58, 0);
    impost.castShadow = true;
    gate.add(impost);
  });

  // 2. Main Central Horseshoe Arch Tower (y = 1.65..8.5)
  const mainArch = createHorseshoeArchWall(10.6, 6.9, 2.95, 2.85, 4.7, 1.65, stoneMat);
  gate.add(mainArch);

  // Radial stone voussoirs framing the grand arch
  const voussoirCount = 15;
  for (let v = 0; v < voussoirCount; v++) {
    const ang = -0.15 + (v / (voussoirCount - 1)) * (Math.PI + 0.3);
    const vr = 3.45;
    const block = createStoneBox(
      0.56,
      0.62,
      3.14,
      v % 2 === 0 ? sandstoneTrimMat : stoneMat,
      0.24
    );
    block.position.set(Math.cos(ang) * vr, 4.7 + Math.sin(ang) * vr, 0);
    block.rotation.z = ang - Math.PI / 2;
    gate.add(block);
  }

  // Crisp white plaster border around central rectangular arch tower
  const towerFrameTop = new THREE.Mesh(new THREE.BoxGeometry(10.85, 0.22, 3.12), creamPlasterMat);
  towerFrameTop.position.set(0, 8.5, 0);
  gate.add(towerFrameTop);
  [-5.32, 5.32].forEach((fx) => {
    const sideTrim = new THREE.Mesh(new THREE.BoxGeometry(0.2, 6.85, 3.12), creamPlasterMat);
    sideTrim.position.set(fx, 5.1, 0);
    gate.add(sideTrim);
  });

  // 3. Double-Tier Exposed Timber Pergola Cornice + Sloped Green Tile Roof + 5 Rooftop Fins
  const lowerEave = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.26, 4.15), pergolaWoodMat);
  lowerEave.position.set(0, 8.75, 0);
  lowerEave.castShadow = true;
  gate.add(lowerEave);

  // Lower corbel rafter beams projecting forward/back
  for (let bx = -5.2; bx <= 5.2; bx += 1.04) {
    const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 4.85), pergolaWoodMat);
    rafter.position.set(bx, 8.95, 0);
    gate.add(rafter);
  }

  // Upper pergola cross-beams & struts
  const upperShelf = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.26, 4.95), pergolaWoodMat);
  upperShelf.position.set(0, 9.48, 0);
  upperShelf.castShadow = true;
  gate.add(upperShelf);

  [-4.4, -1.6, 1.6, 4.4].forEach((px) => {
    [-1.9, 1.9].forEach((pz) => {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.56, 0.22), pergolaWoodMat);
      strut.position.set(px, 9.22, pz);
      gate.add(strut);
    });
  });

  [-1.95, 1.95].forEach((bz) => {
    const crossTie = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.2, 0.22), pergolaWoodMat);
    crossTie.position.set(0, 9.28, bz);
    gate.add(crossTie);
  });

  // Sloped hipped green glazed-tile roof
  const mainRoof = new THREE.Mesh(new THREE.ConeGeometry(7.2, 1.45, 4), roofMat);
  mainRoof.rotation.y = Math.PI / 4;
  mainRoof.scale.set(1.26, 1, 0.54);
  mainRoof.position.set(0, 10.3, 0);
  mainRoof.castShadow = true;
  gate.add(mainRoof);

  // Signature 5 alternating blue & coral-orange angled rooftop fins from image_dff836f8.png
  [-3.8, -1.9, 0, 1.9, 3.8].forEach((fx, idx) => {
    const isBlue = idx % 2 === 0;
    const mat = isBlue ? finBlueMat : finOrangeMat;
    const finGroup = new THREE.Group();
    finGroup.position.set(fx, 10.72, 0);

    const verticalLeg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.18, 0.22), mat);
    verticalLeg.position.set(-0.22, 0.58, 0);
    const angledBrace = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.32, 0.18), mat);
    angledBrace.position.set(0.18, 0.52, 0);
    angledBrace.rotation.z = 0.52;
    finGroup.add(verticalLeg, angledBrace);
    gate.add(finGroup);
  });

  // 4. Stepped Side Wings flanking central arch (left diagonal ramp buttress + right 2-window wing)
  [-6.85, 6.85].forEach((wx, sideIdx) => {
    const wingWall = createStoneBox(3.1, 5.4, 2.35, stoneMat);
    wingWall.position.set(wx, 2.7, -0.15);
    wingWall.castShadow = true;
    wingWall.receiveShadow = true;
    gate.add(wingWall);

    const wingRoof = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.35, 2.75), roofMat);
    wingRoof.position.set(wx, 5.55, -0.15);
    wingRoof.rotation.x = 0.22;
    gate.add(wingRoof);

    if (sideIdx === 1) {
      // Two stacked white-trimmed keyhole windows on right wing
      addSmallArchedNiche(gate, wx, 4.1, 1.05, 0.55, 0.85);
      addSmallArchedNiche(gate, wx, 2.1, 1.05, 0.55, 0.85);
    } else {
      // Left diagonal arched flying buttress connecting wing down to gatehouse
      const diagBeam = createStoneBox(3.4, 0.55, 1.15, stoneMat);
      diagBeam.position.set(-7.6, 4.15, 0.3);
      diagBeam.rotation.z = 0.58;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.14, 1.2), creamPlasterMat);
      trim.position.set(-7.6, 4.42, 0.3);
      trim.rotation.z = 0.58;
      gate.add(diagBeam, trim);
    }
  });

  // 5. Left & Right Gatehouse Pavilions with Smaller Horseshoe Pedestrian Arches + Flagpoles
  [-11.1, 11.1].forEach((gx, sideIdx) => {
    const pavilion = createHorseshoeArchWall(5.2, 4.1, 2.75, 1.25, 1.75, 0, stoneMat);
    pavilion.position.set(gx, 0, 0.2);
    gate.add(pavilion);

    const pavRoof = new THREE.Mesh(new THREE.ConeGeometry(3.75, 1.05, 4), roofMat);
    pavRoof.rotation.y = Math.PI / 4;
    pavRoof.scale.set(1.06, 1, 0.68);
    pavRoof.position.set(gx, 4.62, 0.2);
    pavRoof.castShadow = true;
    gate.add(pavRoof);

    // Arched white lancet windows beside each pavilion arch
    const innerEdge = sideIdx === 0 ? gx + 1.85 : gx - 1.85;
    addSmallArchedNiche(gate, innerEdge, 2.1, 1.6, 0.45, 0.72);
    addSmallArchedNiche(gate, sideIdx === 0 ? gx - 1.85 : gx + 1.85, 2.1, 1.6, 0.45, 0.72);

    // 4 slender metallic flagpoles in front of each gatehouse
    const poleOriginX = sideIdx === 0 ? gx + 2.35 : gx - 2.35;
    for (let f = 0; f < 4; f++) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.055, 6.4, 6), poleSilverMat);
      pole.position.set(poleOriginX + (f - 1.5) * 0.42, 3.2, 1.95 + (f % 2) * 0.28);
      gate.add(pole);
    }
  });

  // 6. Extended Stone & Green-Tile Forest Boundary Wall (from ±13.7m out to ±22m = full 44m segment)
  [-17.85, 17.85].forEach((bx) => {
    const lowWall = createStoneBox(8.3, 1.15, 0.9, stoneMat);
    lowWall.position.set(bx, 0.58, 0.15);
    lowWall.receiveShadow = true;
    gate.add(lowWall);

    [-3.4, 0, 3.4].forEach((px) => {
      const pillar = createStoneBox(0.95, 3.15, 1.05, stoneMat);
      pillar.position.set(bx + px, 1.58, 0.15);
      gate.add(pillar);
    });

    const topLintel = createStoneBox(8.3, 0.55, 0.95, stoneMat);
    topLintel.position.set(bx, 3.15, 0.15);
    const coping = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.36, 1.32), roofMat);
    coping.position.set(bx, 3.6, 0.15);
    gate.add(topLintel, coping);

    // Open forest iron bars in wall bays
    [-1.7, 1.7].forEach((bayX) => {
      for (let b = -3; b <= 3; b++) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.7, 0.04), darkIronMat);
        bar.position.set(bx + bayX + b * 0.34, 2.0, 0.15);
        gate.add(bar);
      }
    });
  });

  // 7. Paved Stone Forecourt & Walk-through Forest Trail + Park Lanterns
  const forecourt = new THREE.Mesh(new THREE.BoxGeometry(28.0, 0.14, 5.4), trailStoneMat);
  forecourt.position.set(0, 0.06, 2.2);
  forecourt.receiveShadow = true;
  gate.add(forecourt);

  const trail = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.14, 26.0), trailStoneMat);
  trail.position.set(0, 0.06, -13.0);
  trail.receiveShadow = true;
  gate.add(trail);

  [-3.1, 3.1].forEach((cx) => {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 24.0), whitewashMat);
    curb.position.set(cx, 0.11, -13.0);
    gate.add(curb);
  });

  [-7.5, -16.5].forEach((lz) => {
    [-3.3, 3.3].forEach((lx) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 3.2, 6), darkIronMat);
      post.position.set(lx, 1.6, lz);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), lampGlowMat);
      bulb.position.set(lx, 3.28, lz);
      gate.add(post, bulb);
    });
  });

  portailleProto = bakeAndMergeGroup(gate);
  return portailleProto.clone(true);
}

/**
 * Continuous 44m rustic stone & green-tile park perimeter wall for Kharouba forest segments
 * without the main Portaille, keeping the pine forest visible behind iron fence bays.
 */
export function createKharoubaForestWallSegment(): THREE.Group {
  if (forestWallProto) return forestWallProto.clone(true);

  const stoneMat = getFieldstoneMaterial();
  const roofMat = getGreenTileMaterial();
  const wall = new THREE.Group();

  const base = createStoneBox(SEGMENT_LENGTH, 1.15, 0.9, stoneMat);
  base.position.set(0, 0.58, 0);
  base.receiveShadow = true;
  wall.add(base);

  const topHeader = createStoneBox(SEGMENT_LENGTH, 0.52, 0.94, stoneMat);
  topHeader.position.set(0, 3.1, 0);
  const coping = new THREE.Mesh(new THREE.BoxGeometry(SEGMENT_LENGTH, 0.38, 1.32), roofMat);
  coping.position.set(0, 3.55, 0);
  wall.add(topHeader, coping);

  const bayCount = 8;
  const step = SEGMENT_LENGTH / bayCount;
  for (let i = 0; i <= bayCount; i++) {
    const px = -SEGMENT_LENGTH / 2 + i * step;
    if (i < bayCount) {
      const pillar = createStoneBox(0.95, 3.15, 1.05, stoneMat);
      pillar.position.set(px, 1.58, 0);
      pillar.castShadow = true;
      wall.add(pillar);

      if (i % 2 === 0) {
        addSmallArchedNiche(wall, px, 1.75, 0.54, 0.44, 0.72);
      }

      const bayCenter = px + step * 0.5;
      for (let b = -4; b <= 4; b++) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.045, 1.72, 0.045), darkIronMat);
        bar.position.set(bayCenter + b * 0.44, 2.0, 0);
        wall.add(bar);
      }
    }
  }

  forestWallProto = bakeAndMergeGroup(wall);
  return forestWallProto.clone(true);
}

/**
 * Mediterranean Aleppo Pine & coastal forest tree for Kharouba Forest.
 */
export function createForestPineTree(variant = 0): THREE.Group {
  const key = ((variant % 3) + 3) % 3;
  const cached = pineProtos.get(key);
  if (cached) return cached.clone(true);

  const tree = new THREE.Group();
  const height = 8.4 + key * 1.4;
  const leanX = key === 1 ? 0.35 : key === 2 ? -0.28 : 0.1;

  // Tall slightly curving pine trunk
  const lowerTrunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.34, height * 0.58, 7),
    pineBarkMat
  );
  lowerTrunk.position.set(leanX * 0.3, height * 0.29, 0);
  lowerTrunk.rotation.z = -leanX * 0.12;
  lowerTrunk.castShadow = true;
  tree.add(lowerTrunk);

  const upperTrunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.22, height * 0.35, 7),
    pineBarkMat
  );
  upperTrunk.position.set(leanX * 0.75, height * 0.68, 0);
  upperTrunk.rotation.z = -leanX * 0.2;
  tree.add(upperTrunk);

  // Forking pine branches supporting wide Mediterranean umbrella-pine foliage clouds
  const canopyPads: [number, number, number, number, number, number, THREE.Material][] = [
    [leanX, height * 0.86, 0, 2.65, 1.15, 2.55, pineMidMat],
    [leanX - 1.25, height * 0.74, 0.85, 1.75, 0.88, 1.7, pineDarkMat],
    [leanX + 1.3, height * 0.78, -0.75, 1.85, 0.92, 1.75, pineMidMat],
    [leanX + 0.15, height * 0.98, 0.25, 1.9, 0.92, 1.85, pineLightMat],
    [leanX - 0.65, height * 0.84, -1.15, 1.55, 0.82, 1.55, pineDarkMat],
  ];

  canopyPads.forEach(([px, py, pz, sx, sy, sz, mat]) => {
    const pad = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), mat);
    pad.scale.set(sx, sy, sz);
    pad.position.set(px, py, pz);
    pad.castShadow = true;
    pad.receiveShadow = true;
    tree.add(pad);
  });

  const baked = bakeAndMergeGroup(tree);
  pineProtos.set(key, baked);
  return baked.clone(true);
}

export function disposeKharoubaPortailleCache() {
  const disposeGroup = (g: THREE.Group | null) => {
    if (!g) return;
    g.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).geometry.dispose();
      }
    });
  };
  disposeGroup(portailleProto);
  portailleProto = null;
  disposeGroup(forestWallProto);
  forestWallProto = null;
  pineProtos.forEach((g) => disposeGroup(g));
  pineProtos.clear();

  if (fieldstoneMat) {
    fieldstoneMat.dispose();
    fieldstoneMat = null;
  }
  if (fieldstoneTex) {
    fieldstoneTex.dispose();
    fieldstoneTex = null;
  }
  if (greenTileMat) {
    greenTileMat.dispose();
    greenTileMat = null;
  }
  if (greenTileTex) {
    greenTileTex.dispose();
    greenTileTex = null;
  }
}
