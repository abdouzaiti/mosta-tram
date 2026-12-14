import * as THREE from 'three';
import { SEGMENT_LENGTH } from '../game/GameState';
import { bakeAndMergeGroup, createPalmTree } from './BuildingGenerator';
import { textureLibrary } from './ProceduralTextures';

let jame3BadrProto: THREE.Group | null = null;

let marblePlazaTex: THREE.CanvasTexture | null = null;
let moucharabiehTex: THREE.CanvasTexture | null = null;
let calligraphyTex: THREE.CanvasTexture | null = null;
let roofTileTex: THREE.CanvasTexture | null = null;
let redWhiteCurbTex: THREE.CanvasTexture | null = null;

const marblePlazaMat = new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.08 });
const moucharabiehMat = new THREE.MeshStandardMaterial({ roughness: 0.65 });
const calligraphyMat = new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.25 });
const roofTileMat = new THREE.MeshStandardMaterial({ roughness: 0.82 });
const rwCurbMat = new THREE.MeshStandardMaterial({ roughness: 0.72 });

const wallCreamMat = new THREE.MeshStandardMaterial({ color: 0xeee8dc, roughness: 0.76 });
const wallWarmBeigeMat = new THREE.MeshStandardMaterial({ color: 0xdfd3be, roughness: 0.8 });
const dadoTerracottaMat = new THREE.MeshStandardMaterial({ color: 0x732d27, roughness: 0.84 });
const stoneFrameBrownMat = new THREE.MeshStandardMaterial({ color: 0x6b4034, roughness: 0.82 });
const goldTrimMat = new THREE.MeshStandardMaterial({
  color: 0xd4a428,
  roughness: 0.3,
  metalness: 0.82,
});
const woodDoorMat = new THREE.MeshStandardMaterial({ color: 0x4e2715, roughness: 0.68 });
const archGlassDarkMat = new THREE.MeshPhysicalMaterial({
  color: 0x16322f,
  roughness: 0.14,
  metalness: 0.45,
  clearcoat: 0.85,
});
const lanternGlowMat = new THREE.MeshStandardMaterial({
  color: 0xfef3c7,
  emissive: 0xf59e0b,
  emissiveIntensity: 1.55,
  roughness: 0.35,
});
const spireSlateMat = new THREE.MeshStandardMaterial({
  color: 0x64748b,
  roughness: 0.48,
  metalness: 0.35,
});

// Garden, fountain & esplanade materials matching the photos
const planterGraniteMat = new THREE.MeshStandardMaterial({ color: 0x7b828a, roughness: 0.65 });
const benchRedWoodMat = new THREE.MeshStandardMaterial({ color: 0xb93822, roughness: 0.72 });
const lawnGreenMat = new THREE.MeshStandardMaterial({ color: 0x3b7a2c, roughness: 0.94 });
const soilMat = new THREE.MeshStandardMaterial({ color: 0x5c422c, roughness: 0.96 });
const trunkWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.85 });
const trunkBarkMat = new THREE.MeshStandardMaterial({ color: 0x5d432c, roughness: 0.94 });
const foliageDeepMat = new THREE.MeshStandardMaterial({ color: 0x245526, roughness: 0.88 });
const foliageBrightMat = new THREE.MeshStandardMaterial({ color: 0x387431, roughness: 0.86 });
const fountainWaterMat = new THREE.MeshPhysicalMaterial({
  color: 0x167874,
  roughness: 0.12,
  metalness: 0.1,
  clearcoat: 0.9,
});
const kioskGreyMat = new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.6 });
const kioskRedTrimMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.5 });
const metalPoleMat = new THREE.MeshStandardMaterial({
  color: 0x475569,
  roughness: 0.38,
  metalness: 0.68,
});
const lampLedMat = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  emissive: 0xfef9c3,
  emissiveIntensity: 1.9,
});

let flagPoleMat: THREE.MeshStandardMaterial | null = null;

function ensureTextures() {
  if (!marblePlazaTex) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#cdd3d8';
    ctx.fillRect(0, 0, 512, 512);

    const tile = 64;
    for (let r = 0; r < 8; r++) {
      for (let col = 0; col < 8; col++) {
        const tone = 196 + ((r * 17 + col * 31) % 24);
        ctx.fillStyle = `rgb(${tone}, ${tone + 4}, ${tone + 8})`;
        ctx.fillRect(col * tile + 1, r * tile + 1, tile - 2, tile - 2);
      }
    }
    // Subtle natural grey marble veining (matches image_370198cb.png polished esplanade)
    ctx.strokeStyle = 'rgba(90, 100, 112, 0.22)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 42; i++) {
      const sx = (i * 97) % 512;
      const sy = (i * 151) % 512;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx + 28, sy + 16, sx + 54, sy - 10);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 8);
    tex.anisotropy = 4;
    marblePlazaTex = tex;
    marblePlazaMat.map = tex;
    marblePlazaMat.needsUpdate = true;
  }

  if (!moucharabiehTex) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    // Deep shadow backing behind sculpted white Moorish star latticework
    ctx.fillStyle = '#1e2b3a';
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = '#f4f6f8';
    ctx.lineWidth = 5;
    const step = 64;
    for (let y = 0; y < 256; y += step) {
      for (let x = 0; x < 256; x += step) {
        const cx = x + step * 0.5;
        const cy = y + step * 0.5;
        // 8-pointed interlocking star rosette
        ctx.strokeRect(cx - 17, cy - 17, 34, 34);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(Math.PI / 4);
        ctx.strokeRect(-17, -17, 34, 34);
        ctx.restore();

        // Connecting crossbars
        ctx.beginPath();
        ctx.moveTo(x, cy);
        ctx.lineTo(x + step, cy);
        ctx.moveTo(cx, y);
        ctx.lineTo(cx, y + step);
        ctx.stroke();
      }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 5);
    tex.anisotropy = 4;
    moucharabiehTex = tex;
    moucharabiehMat.map = tex;
    moucharabiehMat.needsUpdate = true;
  }

  if (!calligraphyTex) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 192;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#5c3329';
    ctx.fillRect(0, 0, 512, 192);
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 10;
    ctx.strokeRect(12, 12, 488, 168);

    ctx.fillStyle = '#facc15';
    ctx.textAlign = 'center';
    ctx.font = 'bold 58px "Arial", sans-serif';
    ctx.fillText('مسجد بدر  •  مستغانم', 256, 108);
    ctx.font = 'bold 26px "Arial", sans-serif';
    ctx.fillStyle = '#fde68a';
    ctx.fillText('MOSQUÉE BADR', 256, 152);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    calligraphyTex = tex;
    calligraphyMat.map = tex;
    calligraphyMat.needsUpdate = true;
  }

  if (!roofTileTex) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#a64430';
    ctx.fillRect(0, 0, 256, 256);

    for (let x = 0; x < 256; x += 16) {
      ctx.fillStyle = x % 32 === 0 ? '#933724' : '#b8513b';
      ctx.fillRect(x, 0, 12, 256);
    }
    for (let y = 0; y < 256; y += 24) {
      ctx.fillStyle = 'rgba(40, 12, 8, 0.24)';
      ctx.fillRect(0, y, 256, 4);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 3);
    roofTileTex = tex;
    roofTileMat.map = tex;
    roofTileMat.needsUpdate = true;
  }

  if (!redWhiteCurbTex) {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#c81e1e' : '#f1f5f9';
      ctx.fillRect(0, i * 64, 64, 64);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 7);
    redWhiteCurbTex = tex;
    rwCurbMat.map = tex;
    rwCurbMat.needsUpdate = true;
  }

  if (!flagPoleMat) {
    flagPoleMat = new THREE.MeshStandardMaterial({
      map: textureLibrary.getAlgerianStreetFlagTexture(),
      roughness: 0.72,
      side: THREE.DoubleSide,
    });
  }
}

function buildPlanterWithBench(radius: number): THREE.Group {
  const grp = new THREE.Group();
  const baseWall = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius + 0.06, 0.62, 18),
    planterGraniteMat
  );
  baseWall.position.y = 0.31;
  baseWall.castShadow = true;
  baseWall.receiveShadow = true;
  grp.add(baseWall);

  // Red painted wooden curved seat blocks around the stone ring (exact detail from image_c952ef91.png)
  const slats = 14;
  for (let i = 0; i < slats; i++) {
    const a = (i / slats) * Math.PI * 2;
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.09, 0.34), benchRedWoodMat);
    slat.position.set(
      Math.cos(a) * (radius - 0.14),
      0.66,
      Math.sin(a) * (radius - 0.14)
    );
    slat.rotation.y = -a + Math.PI / 2;
    slat.castShadow = true;
    grp.add(slat);
  }

  const soil = new THREE.Mesh(new THREE.CylinderGeometry(radius - 0.32, radius - 0.32, 0.06, 16), soilMat);
  soil.position.y = 0.58;
  grp.add(soil);
  return grp;
}

/**
 * Leaning curved palm emerging diagonally across the plaza just like image_c952ef91.png & image_370198cb.png
 */
function buildLeaningPlazaPalm(): THREE.Group {
  const g = new THREE.Group();
  const stem = createPalmTree(8.6);
  stem.rotation.z = -0.34;
  stem.rotation.x = 0.1;
  g.add(stem);

  // Signature white-painted protective lower collar band
  const whiteBase = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 1.4, 8), trunkWhiteMat);
  whiteBase.position.set(0.22, 0.65, -0.05);
  whiteBase.rotation.z = -0.34;
  g.add(whiteBase);
  return g;
}

/**
 * Mature rounded Mediterranean plaza shade tree with distinctive whitewashed lower trunk (image_fa9bd93e.png)
 */
function buildWhiteTrunkFicusTree(scale = 1.0): THREE.Group {
  const t = new THREE.Group();
  const whiteTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 1.75, 8), trunkWhiteMat);
  whiteTrunk.position.y = 0.88;
  whiteTrunk.castShadow = true;
  const upperTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.18, 1.4, 8), trunkBarkMat);
  upperTrunk.position.y = 2.4;
  t.add(whiteTrunk, upperTrunk);

  const puffs: [number, number, number, number, boolean][] = [
    [0, 3.8, 0, 1.65, true],
    [-0.95, 3.45, 0.55, 1.18, false],
    [0.95, 3.5, -0.45, 1.22, true],
    [0.2, 4.45, 0.6, 1.15, false],
  ];
  puffs.forEach(([px, py, pz, r, bright]) => {
    const puff = new THREE.Mesh(
      new THREE.DodecahedronGeometry(r, 1),
      bright ? foliageBrightMat : foliageDeepMat
    );
    puff.scale.set(1.15, 0.82, 1.12);
    puff.position.set(px, py, pz);
    puff.castShadow = true;
    puff.receiveShadow = true;
    t.add(puff);
  });

  t.scale.setScalar(scale);
  return t;
}

function buildModernParkLamp(): THREE.Group {
  const l = new THREE.Group();
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.48, 0.28), metalPoleMat);
  plinth.position.y = 0.24;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.075, 4.7, 8), metalPoleMat);
  mast.position.set(0.32, 2.55, 0);
  mast.rotation.z = -0.14;
  mast.castShadow = true;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.18), metalPoleMat);
  head.position.set(0.75, 4.82, 0);
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.14), lampLedMat);
  led.position.set(0.75, 4.78, 0);
  l.add(plinth, mast, head, led);
  return l;
}

/**
 * Circular granite garden fountain centered in the mosque plaza (image_370198cb.png)
 */
function buildPlazaFountain(): THREE.Group {
  const f = new THREE.Group();
  const outerWall = new THREE.Mesh(new THREE.CylinderGeometry(2.85, 2.95, 0.52, 24), planterGraniteMat);
  outerWall.position.y = 0.26;
  outerWall.receiveShadow = true;
  outerWall.castShadow = true;
  const coping = new THREE.Mesh(new THREE.TorusGeometry(2.74, 0.18, 6, 24), marblePlazaMat);
  coping.rotation.x = Math.PI / 2;
  coping.position.y = 0.54;
  const water = new THREE.Mesh(new THREE.CylinderGeometry(2.58, 2.58, 0.1, 22), fountainWaterMat);
  water.position.y = 0.42;
  const centerPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 0.85, 10), planterGraniteMat);
  centerPedestal.position.y = 0.48;
  f.add(outerWall, coping, water, centerPedestal);
  return f;
}

/**
 * Corner red-roofed street kiosk on the front edge of the mosque esplanade (image_fa9bd93e.png)
 */
function buildPlazaCornerKiosk(): THREE.Group {
  const k = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.35, 2.9), kioskGreyMat);
  body.position.y = 1.18;
  body.castShadow = true;
  body.receiveShadow = true;
  const band = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.34, 3.08), kioskRedTrimMat);
  band.position.y = 2.42;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.22, 3.22), kioskGreyMat);
  roof.position.y = 2.68;
  k.add(body, band, roof);
  return k;
}

/**
 * Full Mosque Jame3 Badr ("مسجد بدر" - Centre Ville Mostaganem) + its Marble Garden Esplanade:
 * Footprint occupies +X side plaza of ModernMosta segment (x = +4.86 .. +37.5, z = -22.0 .. +22.0):
 * - Foreground / roadside (+Z & -X edge): polished grey marble plaza, red-white curb, corner kiosk,
 *   circular fountain, circular red-wood bench planters with straight & leaning white-trunk date palms,
 *   lawn beds, white-trunk Ficus trees & tilted garden lamps
 * - Mosque Architecture (x = +19.5..+34.5, z = -19..+5):
 *   • Tall monumental entrance block facing +Z (oncoming runner) with terracotta stone frame,
 *     giant white geometric moucharabieh arch panel, twin upper arched windows & gold calligraphy plaque
 *   • Two-tier white nave with terracotta stone dado base, red clay-tiled pitched & aisle roofs,
 *     and clerestory arched windows
 *   • Tall cylindrical cream Minaret at rear-garden corner with 2 tiers of arched slit windows,
 *     warm amber glowing jawsaq lantern & pointed conical cap + gold crescent finial
 */
export function createJame3BadrMonument(): THREE.Group {
  ensureTextures();
  if (jame3BadrProto) return jame3BadrProto.clone(true);

  const g = new THREE.Group();

  // === 1. LIGHT-GREY MARBLE PAVED ESPLANADE & CURB (x = +4.86 .. +38.0, z = -22 .. +22) ===
  const esplanadeSlab = new THREE.Mesh(
    new THREE.BoxGeometry(33.2, 0.28, SEGMENT_LENGTH),
    marblePlazaMat
  );
  esplanadeSlab.position.set(21.6, 0.02, 0);
  esplanadeSlab.receiveShadow = true;
  g.add(esplanadeSlab);

  const curbEdge = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, SEGMENT_LENGTH), rwCurbMat);
  curbEdge.position.set(4.86, 0.04, 0);
  curbEdge.receiveShadow = true;
  g.add(curbEdge);

  // Lawn planter beds framing the roadside edge of the plaza
  [
    { x: 10.6, z: -15.5, w: 5.4, d: 6.2 },
    { x: 10.6, z: 7.5, w: 5.4, d: 5.8 },
  ].forEach((b) => {
    const rim = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.35, 0.24, b.d + 0.35), planterGraniteMat);
    rim.position.set(b.x, 0.22, b.z);
    rim.receiveShadow = true;
    const turf = new THREE.Mesh(new THREE.BoxGeometry(b.w, 0.22, b.d), lawnGreenMat);
    turf.position.set(b.x, 0.25, b.z);
    turf.receiveShadow = true;
    g.add(rim, turf);
  });

  // === 2. PLAZA GARDEN FOUNTAIN, BENCH PALM PLANTERS, WHITE-TRUNK TREES & KIOSK ===
  const fountain = buildPlazaFountain();
  fountain.position.set(11.4, 0.16, -2.5);
  g.add(fountain);

  // Signature circular red-wood bench planter with tall straight white-trunk Date Palm (image_c952ef91.png)
  const frontPlanter = buildPlanterWithBench(1.95);
  frontPlanter.position.set(10.8, 0.16, 15.8);
  g.add(frontPlanter);
  const tallPalm = createPalmTree(11.8);
  tallPalm.position.set(10.8, 0.65, 15.8);
  const palmCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 1.5, 8), trunkWhiteMat);
  palmCollar.position.set(10.8, 1.4, 15.8);
  g.add(tallPalm, palmCollar);

  // Iconic second circular planter + leaning arched Date Palm (image_c952ef91.png & image_370198cb.png)
  const midPlanter = buildPlanterWithBench(1.75);
  midPlanter.position.set(13.6, 0.16, 10.2);
  g.add(midPlanter);
  const leaningPalm = buildLeaningPlazaPalm();
  leaningPalm.position.set(13.6, 0.65, 10.2);
  g.add(leaningPalm);

  const rearPalm = createPalmTree(11.4);
  rearPalm.position.set(16.2, 0.16, -15.5);
  const rearCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, 1.4, 8), trunkWhiteMat);
  rearCollar.position.set(16.2, 0.85, -15.5);
  g.add(rearPalm, rearCollar);

  // White-trunk Ficus shade trees & modern tilted silver park lamps along the promenade
  [
    [8.2, -16.2, 1.08],
    [8.4, 6.2, 0.96],
    [15.8, 16.8, 1.05],
    [28.5, 16.5, 1.1],
  ].forEach(([tx, tz, sc]) => {
    const ficus = buildWhiteTrunkFicusTree(sc);
    ficus.position.set(tx, 0.16, tz);
    g.add(ficus);
  });

  [
    [7.4, -10.2, 0],
    [7.4, 11.4, 0],
    [17.2, 12.6, Math.PI / 2],
  ].forEach(([lx, lz, rot]) => {
    const lamp = buildModernParkLamp();
    lamp.position.set(lx, 0.16, lz);
    lamp.rotation.y = rot;
    g.add(lamp);
  });

  // Front-corner street kiosk (image_fa9bd93e.png bottom-right corner detail)
  const kiosk = buildPlazaCornerKiosk();
  kiosk.position.set(7.2, 0.16, -1.8);
  g.add(kiosk);

  // === 3. MOSQUE JAME3 BADR ARCHITECTURE ===
  const mosque = new THREE.Group();
  // Anchor center of mosque hall at x = +25.2, z = -3.8
  mosque.position.set(25.2, 0.16, -3.8);

  // A. Monumental Front Entrance Portal Block (+Z end facing approaching player, image_e34ce156.png & image_fa9bd93e.png)
  const portalCenterZ = 8.4;
  const portalCore = new THREE.Mesh(new THREE.BoxGeometry(10.8, 15.8, 5.2), stoneFrameBrownMat);
  portalCore.position.set(0, 7.9, portalCenterZ);
  portalCore.castShadow = true;
  portalCore.receiveShadow = true;
  mosque.add(portalCore);

  // White lower facade framing the giant arched moucharabieh screen
  const portalWhitePanel = new THREE.Mesh(
    new THREE.BoxGeometry(7.6, 9.6, 0.35),
    wallCreamMat
  );
  portalWhitePanel.position.set(0, 4.9, portalCenterZ + 2.52);
  mosque.add(portalWhitePanel);

  // Giant Pointed Moucharabieh Screen + Arch Top (+Z facing runner!)
  const archScreen = new THREE.Mesh(new THREE.BoxGeometry(5.6, 6.8, 0.2), moucharabiehMat);
  archScreen.position.set(0, 4.2, portalCenterZ + 2.68);
  const archShape = new THREE.Shape();
  archShape.moveTo(-2.8, 0);
  archShape.absarc(0, 0, 2.8, Math.PI, 0, true);
  archShape.closePath();
  const archGeo = new THREE.ExtrudeGeometry(archShape, {
    depth: 0.2,
    bevelEnabled: false,
    curveSegments: 14,
  });
  archGeo.translate(0, 7.55, portalCenterZ + 2.58);
  const archTop = new THREE.Mesh(archGeo, moucharabiehMat);
  mosque.add(archScreen, archTop);

  // Carved Cream Entrance Doorway Frame & Timber Door at center base of arch
  const doorSurround = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3.2, 0.42), wallWarmBeigeMat);
  doorSurround.position.set(0, 1.6, portalCenterZ + 2.75);
  const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.65, 0.46), woodDoorMat);
  doorLeaf.position.set(0, 1.35, portalCenterZ + 2.78);
  mosque.add(doorSurround, doorLeaf);

  // Upper Monumental Gold-Bordered Frame + Arabic Calligraphy Tablet ("مسجد بدر") + Twin Arched Screens
  const goldUpperFrame = new THREE.Mesh(new THREE.BoxGeometry(8.2, 5.2, 0.32), goldTrimMat);
  goldUpperFrame.position.set(0, 12.6, portalCenterZ + 2.52);
  const brownRecess = new THREE.Mesh(new THREE.BoxGeometry(7.5, 4.5, 0.36), stoneFrameBrownMat);
  brownRecess.position.set(0, 12.6, portalCenterZ + 2.55);
  const calligSign = new THREE.Mesh(new THREE.BoxGeometry(6.4, 2.15, 0.2), calligraphyMat);
  calligSign.position.set(0, 13.7, portalCenterZ + 2.74);
  const upperTwinScreen = new THREE.Mesh(new THREE.BoxGeometry(5.8, 1.65, 0.2), moucharabiehMat);
  upperTwinScreen.position.set(0, 11.4, portalCenterZ + 2.74);
  mosque.add(goldUpperFrame, brownRecess, calligSign, upperTwinScreen);

  // Side (-X facing the avenue & esplanade) Tall Vertical Moucharabieh Ribbon on Entrance Block (image_e34ce156.png left wing!)
  const sideWhiteWing = new THREE.Mesh(new THREE.BoxGeometry(0.32, 14.4, 3.4), wallCreamMat);
  sideWhiteWing.position.set(-5.32, 7.3, portalCenterZ + 0.1);
  const sideMoucharabieh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 12.6, 2.4), moucharabiehMat);
  sideMoucharabieh.position.set(-5.45, 7.2, portalCenterZ + 0.1);
  mosque.add(sideWhiteWing, sideMoucharabieh);

  // Small Algerian Flag planted cleanly at the roadside corner of the entrance block (image_e34ce156.png bottom left)
  const flagStaff = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 5.2, 6), metalPoleMat);
  flagStaff.position.set(-6.0, 2.6, portalCenterZ + 2.4);
  const dzFlag = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.92), flagPoleMat!);
  dzFlag.position.set(-6.0, 4.7, portalCenterZ + 3.1);
  dzFlag.rotation.y = Math.PI / 2;
  mosque.add(flagStaff, dzFlag);

  // B. Main Prayer Hall Nave & Side Aisles (x = -5.6 .. +5.6, z = -12.8 .. +6.0)
  const naveLength = 18.6;
  const naveCenterZ = -3.4;

  // Lower White Aisle Hall + Signature Burgundy-Terracotta Bottom Dado Skirt (image_c952ef91.png & image_fa9bd93e.png)
  const lowerHall = new THREE.Mesh(new THREE.BoxGeometry(11.6, 5.4, naveLength), wallCreamMat);
  lowerHall.position.set(0, 2.7, naveCenterZ);
  lowerHall.castShadow = true;
  lowerHall.receiveShadow = true;
  mosque.add(lowerHall);

  const lowerDado = new THREE.Mesh(new THREE.BoxGeometry(11.78, 1.18, naveLength + 0.15), dadoTerracottaMat);
  lowerDado.position.set(0, 0.59, naveCenterZ);
  mosque.add(lowerDado);

  // Sloped Terracotta Red Clay-Tile Roofs flanking both side aisles
  [-4.25, 4.25].forEach((rx) => {
    const aisleRoof = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.34, naveLength + 0.4), roofTileMat);
    aisleRoof.position.set(rx, 5.85, naveCenterZ);
    aisleRoof.rotation.z = rx < 0 ? 0.38 : -0.38;
    aisleRoof.castShadow = true;
    mosque.add(aisleRoof);
  });

  // Lower Aisle Slim Arched Moucharabieh Windows facing the Garden Promenade (-X)
  for (let wz = naveCenterZ - 6.6; wz <= naveCenterZ + 6.6; wz += 3.3) {
    const winLower = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.85, 0.9), archGlassDarkMat);
    winLower.position.set(-5.82, 3.05, wz);
    mosque.add(winLower);
  }

  // Elevated Upper Nave Clerestory Box + Pitched Terracotta Gable Roof
  const upperNave = new THREE.Mesh(new THREE.BoxGeometry(6.4, 4.5, naveLength), wallCreamMat);
  upperNave.position.set(0, 7.65, naveCenterZ);
  upperNave.castShadow = true;
  mosque.add(upperNave);

  [-1.85, 1.85].forEach((gx) => {
    const gableRoof = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.36, naveLength + 0.5), roofTileMat);
    gableRoof.position.set(gx, 10.45, naveCenterZ);
    gableRoof.rotation.z = gx < 0 ? 0.44 : -0.44;
    gableRoof.castShadow = true;
    mosque.add(gableRoof);
  });

  // Upper Nave Arched Clerestory Windows (image_fa9bd93e.png)
  for (let wz = naveCenterZ - 6.4; wz <= naveCenterZ + 6.4; wz += 3.2) {
    [-3.22, 3.22].forEach((wx) => {
      const cWin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.6, 0.85), archGlassDarkMat);
      cWin.position.set(wx, 8.15, wz);
      mosque.add(cWin);
    });
  }

  // C. Garden-Side Rear Moucharabieh Porch (-Z corner visible from esplanade, exact match to image_c952ef91.png)
  const rearPortalZ = -13.1;
  const rearTerracottaFrame = new THREE.Mesh(new THREE.BoxGeometry(6.2, 8.8, 0.9), dadoTerracottaMat);
  rearTerracottaFrame.position.set(0, 4.4, rearPortalZ);
  rearTerracottaFrame.castShadow = true;
  const rearLattice = new THREE.Mesh(new THREE.BoxGeometry(4.6, 7.9, 1.02), moucharabiehMat);
  rearLattice.position.set(0, 4.4, rearPortalZ - 0.04);
  const rearDoorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.5, 3.2, 1.15), stoneFrameBrownMat);
  rearDoorFrame.position.set(0, 1.6, rearPortalZ - 0.06);
  const rearDoor = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.7, 1.22), woodDoorMat);
  rearDoor.position.set(0, 1.38, rearPortalZ - 0.08);
  const rearPediment = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.65, 1.4), roofTileMat);
  rearPediment.position.set(0, 8.95, rearPortalZ);
  mosque.add(rearTerracottaFrame, rearLattice, rearDoorFrame, rearDoor, rearPediment);

  // D. Iconic Tall Cylindrical Cream Minaret (corner beside nave & garden, seen in all 4 photos!)
  const minaret = new THREE.Group();
  minaret.position.set(-4.6, 0, -10.8);

  const mBase = new THREE.Mesh(new THREE.BoxGeometry(4.4, 5.4, 4.4), wallCreamMat);
  mBase.position.y = 2.7;
  mBase.castShadow = true;
  const mShaft = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.22, 13.8, 20), wallCreamMat);
  mShaft.position.y = 12.1;
  mShaft.castShadow = true;
  mShaft.receiveShadow = true;
  minaret.add(mBase, mShaft);

  // Two tiers of arched slit windows around the minaret shaft (image_370198cb.png)
  [10.2, 14.4].forEach((wy) => {
    for (let aIdx = 0; aIdx < 6; aIdx++) {
      const ang = (aIdx / 6) * Math.PI * 2;
      const slit = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.88, 0.2), archGlassDarkMat);
      slit.position.set(Math.sin(ang) * 2.12, wy, Math.cos(ang) * 2.12);
      slit.rotation.y = ang;
      minaret.add(slit);
    }
  });

  // Balcony Cornice Ring + Terracotta Band + Glowing Octagonal Lantern Gallery (Jawsaq, image_fa9bd93e.png)
  const cornice = new THREE.Mesh(new THREE.CylinderGeometry(2.38, 2.12, 0.55, 20), wallWarmBeigeMat);
  cornice.position.y = 19.05;
  const redNeck = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.85, 0.35, 12), dadoTerracottaMat);
  redNeck.position.y = 19.48;
  const lanternBody = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.48, 2.65, 8), wallCreamMat);
  lanternBody.position.y = 20.9;
  lanternBody.castShadow = true;
  const lanternGlow = new THREE.Mesh(new THREE.CylinderGeometry(1.52, 1.52, 1.7, 8), lanternGlowMat);
  lanternGlow.position.y = 20.9;
  const lanternCap = new THREE.Mesh(new THREE.CylinderGeometry(1.72, 1.58, 0.35, 8), dadoTerracottaMat);
  lanternCap.position.y = 22.3;
  const coneSpire = new THREE.Mesh(new THREE.ConeGeometry(1.55, 2.6, 8), spireSlateMat);
  coneSpire.position.y = 23.75;
  coneSpire.castShadow = true;

  // Golden brass crescent-moon finial pole (Hilal)
  const finialRod = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 1.45, 6), goldTrimMat);
  finialRod.position.y = 25.55;
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), goldTrimMat);
  orb.position.y = 25.4;
  const crescent = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.055, 6, 12, Math.PI * 1.45), goldTrimMat);
  crescent.position.y = 26.35;
  crescent.rotation.z = -0.35;

  minaret.add(
    cornice,
    redNeck,
    lanternBody,
    lanternGlow,
    lanternCap,
    coneSpire,
    finialRod,
    orb,
    crescent
  );
  mosque.add(minaret);

  g.add(mosque);

  jame3BadrProto = bakeAndMergeGroup(g);
  return jame3BadrProto.clone(true);
}

export function disposeJame3BadrCache() {
  if (jame3BadrProto) {
    jame3BadrProto.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).geometry.dispose();
      }
    });
    jame3BadrProto = null;
  }

  [marblePlazaTex, moucharabiehTex, calligraphyTex, roofTileTex, redWhiteCurbTex].forEach((t) =>
    t?.dispose()
  );
  marblePlazaTex = null;
  moucharabiehTex = null;
  calligraphyTex = null;
  roofTileTex = null;
  redWhiteCurbTex = null;

  marblePlazaMat.map = null;
  moucharabiehMat.map = null;
  calligraphyMat.map = null;
  roofTileMat.map = null;
  rwCurbMat.map = null;

  if (flagPoleMat) {
    flagPoleMat.dispose();
    flagPoleMat = null;
  }
}
