import * as THREE from 'three';
import { SEGMENT_LENGTH } from '../game/GameState';
import { bakeAndMergeGroup } from './BuildingGenerator';
import {
  SEA_LEVEL,
  getCornicheLocalSeg,
  roadCenterXAt,
  roadCurveSlopeAt,
  terrainHeightAt,
  terrainSlopeAt,
} from './MostaWorld';
import { safeRoundRect, textureLibrary } from './ProceduralTextures';
import { createSalamandreEntryPlaque } from './SalamandreLandmark';

// --- Cached procedural textures & materials ---
let greyPaverTex: THREE.CanvasTexture | null = null;
let greyPaverNorm: THREE.DataTexture | null = null;
let greyPaverMat: THREE.MeshStandardMaterial | null = null;

let stonePillarTex: THREE.CanvasTexture | null = null;
let stonePillarMat: THREE.MeshStandardMaterial | null = null;

let retainingWallTex: THREE.CanvasTexture | null = null;
let retainingWallMat: THREE.MeshStandardMaterial | null = null;

let rwCurbTex: THREE.CanvasTexture | null = null;
let rwCurbMat: THREE.MeshStandardMaterial | null = null;

let tactileMedianTex: THREE.CanvasTexture | null = null;
let tactileMedianMat: THREE.MeshStandardMaterial | null = null;

let parkingAsphaltTex: THREE.CanvasTexture | null = null;
let parkingAsphaltMat: THREE.MeshStandardMaterial | null = null;

let grassMeadowTex: THREE.CanvasTexture | null = null;
let grassMeadowMat: THREE.MeshStandardMaterial | null = null;

const copingConcreteMat = new THREE.MeshStandardMaterial({
  color: 0xc9ccd1,
  roughness: 0.84,
});
const steelRailMat = new THREE.MeshStandardMaterial({
  color: 0x3b434d,
  roughness: 0.36,
  metalness: 0.72,
});
const lampPoleMat = new THREE.MeshStandardMaterial({
  color: 0x9aa4b0,
  roughness: 0.34,
  metalness: 0.78,
});
const lampGlowMat = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  emissive: 0xfef08a,
  emissiveIntensity: 2.2,
});
const cliffRockMat = new THREE.MeshStandardMaterial({
  color: 0x9f7e58,
  normalMap: textureLibrary.getStuccoNormalMap(),
  normalScale: new THREE.Vector2(1.2, 1.2),
  roughness: 0.94,
});
const cliffDarkRockMat = new THREE.MeshStandardMaterial({
  color: 0x5c4c3a,
  roughness: 0.95,
});
const binBlueMat = new THREE.MeshStandardMaterial({
  color: 0x0284c7,
  roughness: 0.45,
});
const grassBladeBrightMat = new THREE.MeshStandardMaterial({
  color: 0x3f8f37,
  roughness: 0.86,
});
const grassBladeMidMat = new THREE.MeshStandardMaterial({
  color: 0x2e6f2d,
  roughness: 0.9,
});
const grassBladeOliveMat = new THREE.MeshStandardMaterial({
  color: 0x5d8233,
  roughness: 0.88,
});
const carGlassMat = new THREE.MeshPhysicalMaterial({
  color: 0x101c28,
  roughness: 0.1,
  metalness: 0.7,
  clearcoat: 1.0,
});
const carTireMat = new THREE.MeshStandardMaterial({ color: 0x171a1f, roughness: 0.85 });
const carRimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.8 });
const carHeadlightMat = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  emissive: 0xfef3c7,
  emissiveIntensity: 1.6,
});
const carTaillightMat = new THREE.MeshStandardMaterial({
  color: 0xef4444,
  emissive: 0xdc2626,
  emissiveIntensity: 1.2,
});

// Cached discrete prototype groups
let stonePillarProto: THREE.Group | null = null;
let singleLampProto: THREE.Group | null = null;
let twinLampProto: THREE.Group | null = null;
let blueBinProto: THREE.Group | null = null;
let grassTuftProtoA: THREE.Group | null = null;
let grassTuftProtoB: THREE.Group | null = null;
const parkedCarProtos = new Map<number, THREE.Group>();

// --- Curve conformance math (matches SegmentManager.ts exactly) ---

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function conformCurveGeometry(
  geo: THREE.BufferGeometry,
  segCenterZ: number,
  centerCurveX: number,
  centerTerrainY: number
) {
  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const arr = posAttr.array as Float32Array;

  for (let i = 0; i < arr.length; i += 3) {
    const bx = arr[i];
    const by = arr[i + 1];
    const bz = arr[i + 2];
    const worldZ = segCenterZ + bz;
    const dy = terrainHeightAt(worldZ) - centerTerrainY;
    const dx = roadCenterXAt(worldZ) - centerCurveX;
    const yaw = -Math.atan(roadCurveSlopeAt(worldZ));

    arr[i] = dx + bx * Math.cos(yaw);
    arr[i + 1] = by + dy;
    arr[i + 2] = bz - bx * Math.sin(yaw);
  }
  posAttr.needsUpdate = true;
  geo.computeVertexNormals();
}

function placeOnCornicheCurve(
  obj: THREE.Object3D,
  latX: number,
  localY: number,
  bz: number,
  segCenterZ: number,
  centerCurveX: number,
  centerTerrainY: number,
  extraYaw = 0
) {
  const worldZ = segCenterZ + bz;
  const dy = terrainHeightAt(worldZ) - centerTerrainY;
  const dx = roadCenterXAt(worldZ) - centerCurveX;
  const yaw = -Math.atan(roadCurveSlopeAt(worldZ));
  const pitch = terrainSlopeAt(worldZ);

  obj.position.set(dx + latX * Math.cos(yaw), localY + dy, bz - latX * Math.sin(yaw));
  obj.rotation.set(pitch, yaw + extraYaw, 0, 'YXZ');
}

function curveWorldLocalPoint(
  latX: number,
  localY: number,
  bz: number,
  segCenterZ: number,
  centerCurveX: number,
  centerTerrainY: number
): THREE.Vector3 {
  const worldZ = segCenterZ + bz;
  const dy = terrainHeightAt(worldZ) - centerTerrainY;
  const dx = roadCenterXAt(worldZ) - centerCurveX;
  const yaw = -Math.atan(roadCurveSlopeAt(worldZ));
  return new THREE.Vector3(dx + latX * Math.cos(yaw), localY + dy, bz - latX * Math.sin(yaw));
}

// --- Procedural Textures ---

function ensureMaterials() {
  if (!greyPaverMat) {
    const size = 512;
    const [c, ctx] = makeCanvas(size, size);
    const [hc, hCtx] = makeCanvas(size, size);

    ctx.fillStyle = '#5f646b';
    ctx.fillRect(0, 0, size, size);
    hCtx.fillStyle = '#404040';
    hCtx.fillRect(0, 0, size, size);

    const rows = 16;
    const cols = 10;
    const rh = size / rows;
    const cw = size / cols;

    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (cw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const px = col * cw + offset;
        const py = r * rh;
        const tone = 112 + ((r * 37 + col * 73) % 34);
        const warm = ((r + col) % 3) * 4;
        ctx.fillStyle = `rgb(${tone + warm},${tone + 2},${tone})`;
        ctx.fillRect(px + 2, py + 2, cw - 4, rh - 4);

        // Specular highlight bevel on stone paver top
        ctx.fillStyle = `rgba(255,255,255,0.08)`;
        ctx.fillRect(px + 2, py + 2, cw - 4, 4);

        const hv = 168 + ((r * 29 + col * 41) % 52);
        hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
        hCtx.fillRect(px + 2, py + 2, cw - 4, rh - 4);
      }
    }

    greyPaverTex = new THREE.CanvasTexture(c);
    greyPaverTex.colorSpace = THREE.SRGBColorSpace;
    greyPaverTex.wrapS = THREE.RepeatWrapping;
    greyPaverTex.wrapT = THREE.RepeatWrapping;
    greyPaverTex.repeat.set(2, 10);
    greyPaverTex.anisotropy = 4;

    // Simple height-to-normal conversion
    const src = hCtx.getImageData(0, 0, size, size).data;
    const normBytes = new Uint8Array(size * size * 4);
    const sample = (x: number, y: number) =>
      src[((((y + size) % size) * size + ((x + size) % size)) * 4)] / 255;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = (sample(x + 1, y) - sample(x - 1, y)) * 2.4;
        const dy = (sample(x, y + 1) - sample(x, y - 1)) * 2.4;
        const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
        const idx = (y * size + x) * 4;
        normBytes[idx] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
        normBytes[idx + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
        normBytes[idx + 2] = Math.round((inv * 0.5 + 0.5) * 255);
        normBytes[idx + 3] = 255;
      }
    }
    greyPaverNorm = new THREE.DataTexture(normBytes, size, size, THREE.RGBAFormat);
    greyPaverNorm.wrapS = THREE.RepeatWrapping;
    greyPaverNorm.wrapT = THREE.RepeatWrapping;
    greyPaverNorm.repeat.set(2, 10);
    greyPaverNorm.needsUpdate = true;

    greyPaverMat = new THREE.MeshStandardMaterial({
      map: greyPaverTex,
      normalMap: greyPaverNorm,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.88,
    });
  }

  if (!stonePillarMat) {
    const [c, ctx] = makeCanvas(256, 256);
    ctx.fillStyle = '#5c5852';
    ctx.fillRect(0, 0, 256, 256);
    for (let r = 0; r < 6; r++) {
      const y = r * (256 / 6);
      const off = (r % 2) * 32;
      for (let col = -1; col < 5; col++) {
        const x = col * 64 + off;
        const base = 104 + ((r * 31 + col * 53) % 36);
        const warm = ((r + col) % 2) * 14;
        ctx.fillStyle = `rgb(${base + warm},${base + warm * 0.6},${base - 6})`;
        ctx.fillRect(x + 3, y + 3, 58, 256 / 6 - 6);
      }
    }
    stonePillarTex = new THREE.CanvasTexture(c);
    stonePillarTex.colorSpace = THREE.SRGBColorSpace;
    stonePillarTex.wrapS = THREE.RepeatWrapping;
    stonePillarTex.wrapT = THREE.RepeatWrapping;
    stonePillarMat = new THREE.MeshStandardMaterial({
      map: stonePillarTex,
      roughness: 0.9,
    });
  }

  if (!retainingWallMat) {
    const [c, ctx] = makeCanvas(512, 256);
    ctx.fillStyle = '#8b7355';
    ctx.fillRect(0, 0, 512, 256);
    for (let r = 0; r < 5; r++) {
      const y = r * 51;
      const off = (r % 2) * 44;
      for (let col = -1; col < 7; col++) {
        const x = col * 86 + off;
        const tone = 174 + ((r * 23 + col * 47) % 34);
        ctx.fillStyle = `rgb(${tone + 18},${tone + 2},${tone - 34})`;
        ctx.fillRect(x + 3, y + 3, 80, 45);
      }
    }
    retainingWallTex = new THREE.CanvasTexture(c);
    retainingWallTex.colorSpace = THREE.SRGBColorSpace;
    retainingWallTex.wrapS = THREE.RepeatWrapping;
    retainingWallTex.wrapT = THREE.RepeatWrapping;
    retainingWallTex.repeat.set(8, 1);
    retainingWallMat = new THREE.MeshStandardMaterial({
      map: retainingWallTex,
      normalMap: textureLibrary.getStuccoNormalMap(),
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: 0.9,
    });
  }

  if (!rwCurbMat) {
    const [c, ctx] = makeCanvas(64, 256);
    ctx.fillStyle = '#e8ecf0';
    ctx.fillRect(0, 0, 64, 256);
    ctx.fillStyle = '#c82333';
    ctx.fillRect(0, 0, 64, 128);
    rwCurbTex = new THREE.CanvasTexture(c);
    rwCurbTex.colorSpace = THREE.SRGBColorSpace;
    rwCurbTex.wrapS = THREE.RepeatWrapping;
    rwCurbTex.wrapT = THREE.RepeatWrapping;
    rwCurbTex.repeat.set(1, 22);
    rwCurbMat = new THREE.MeshStandardMaterial({
      map: rwCurbTex,
      roughness: 0.72,
    });
  }

  if (!tactileMedianMat) {
    // Crisp white concrete edge strips + alternating red & white raised cobble blocks
    const [c, ctx] = makeCanvas(128, 256);
    ctx.fillStyle = '#e5e7eb';
    ctx.fillRect(0, 0, 128, 256);
    // Dark grout channel inside white borders
    ctx.fillStyle = '#475569';
    ctx.fillRect(22, 0, 84, 256);
    // Alternating red & white dome stones
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#b91c1c' : '#f8fafc';
      ctx.beginPath();
      safeRoundRect(ctx, 28, i * 64 + 4, 72, 54, 12);
      ctx.fill();
    }
    tactileMedianTex = new THREE.CanvasTexture(c);
    tactileMedianTex.colorSpace = THREE.SRGBColorSpace;
    tactileMedianTex.wrapS = THREE.RepeatWrapping;
    tactileMedianTex.wrapT = THREE.RepeatWrapping;
    tactileMedianTex.repeat.set(1, 22);
    tactileMedianMat = new THREE.MeshStandardMaterial({
      map: tactileMedianTex,
      roughness: 0.8,
    });
  }

  if (!parkingAsphaltMat) {
    // Painted parking lot surface with white stall stripes + angled chevron turnout markings (image_3a4552f3)
    const [c, ctx] = makeCanvas(512, 1024);
    ctx.fillStyle = '#3c4046';
    ctx.fillRect(0, 0, 512, 1024);
    for (let i = 0; i < 4000; i++) {
      const v = 50 + ((i * 73) % 24);
      ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
      ctx.fillRect((i * 197) % 512, (i * 389) % 1024, 2, 2);
    }

    ctx.fillStyle = '#f1f5f9';
    // Outer parking boundary lines
    ctx.fillRect(16, 12, 10, 1000);
    ctx.fillRect(486, 12, 10, 1000);

    // Entry & exit chevron striping zones
    const drawChevronZone = (yStart: number) => {
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 10;
      for (let k = 0; k < 5; k++) {
        const y = yStart + k * 28;
        ctx.beginPath();
        ctx.moveTo(46, y);
        ctx.lineTo(460, y + 22);
        ctx.stroke();
      }
    };
    drawChevronZone(22);
    drawChevronZone(876);

    // Parallel white parking stall lines along middle turnout
    ctx.fillStyle = '#f8fafc';
    for (let sy = 190; sy <= 820; sy += 64) {
      ctx.fillRect(58, sy, 405, 8);
    }

    parkingAsphaltTex = new THREE.CanvasTexture(c);
    parkingAsphaltTex.colorSpace = THREE.SRGBColorSpace;
    parkingAsphaltTex.anisotropy = 4;
    parkingAsphaltMat = new THREE.MeshStandardMaterial({
      map: parkingAsphaltTex,
      roughness: 0.9,
    });
  }

  if (!grassMeadowMat) {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = '#336b2c';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9000; i++) {
      const x = (i * 173) % 512;
      const y = (i * 311) % 512;
      const pick = i % 4;
      ctx.fillStyle =
        pick === 0
          ? '#438433'
          : pick === 1
          ? '#275923'
          : pick === 2
          ? '#598836'
          : '#3d742c';
      ctx.fillRect(x, y, 3, 5);
    }
    grassMeadowTex = new THREE.CanvasTexture(c);
    grassMeadowTex.colorSpace = THREE.SRGBColorSpace;
    grassMeadowTex.wrapS = THREE.RepeatWrapping;
    grassMeadowTex.wrapT = THREE.RepeatWrapping;
    grassMeadowTex.repeat.set(8, 8);
    grassMeadowMat = new THREE.MeshStandardMaterial({
      map: grassMeadowTex,
      roughness: 0.94,
    });
  }
}

// --- Cached Composite Prop Builders ---

function getStonePillarProto(): THREE.Group {
  if (stonePillarProto) return stonePillarProto.clone(true);
  ensureMaterials();

  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.92, 0.68), stonePillarMat!);
  shaft.position.y = 0.46;
  shaft.castShadow = true;
  shaft.receiveShadow = true;

  const basePlinth = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.12, 0.76), copingConcreteMat);
  basePlinth.position.y = 0.06;

  const topCap = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.13, 0.82), copingConcreteMat);
  topCap.position.y = 0.985;
  topCap.castShadow = true;

  g.add(basePlinth, shaft, topCap);
  stonePillarProto = bakeAndMergeGroup(g);
  return stonePillarProto.clone(true);
}

function getSingleLampProto(): THREE.Group {
  if (singleLampProto) return singleLampProto.clone(true);
  const g = new THREE.Group();

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.25, 8), copingConcreteMat);
  base.position.y = 0.12;
  const lowerMast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 2.2, 8), lampPoleMat);
  lowerMast.position.y = 1.25;
  const upperMast = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 4.3, 8), lampPoleMat);
  upperMast.position.y = 4.45;
  upperMast.castShadow = true;

  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.048, 1.45, 6), lampPoleMat);
  arm.position.set(0.62, 6.62, 0);
  arm.rotation.z = -1.28;

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.09, 0.24), lampPoleMat);
  head.position.set(1.32, 6.84, 0);
  const lens = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.04, 0.18), lampGlowMat);
  lens.position.set(1.32, 6.79, 0);

  g.add(base, lowerMast, upperMast, arm, head, lens);
  singleLampProto = bakeAndMergeGroup(g);
  return singleLampProto.clone(true);
}

function getTwinLampProto(): THREE.Group {
  if (twinLampProto) return twinLampProto.clone(true);
  const g = new THREE.Group();

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.46), copingConcreteMat);
  base.position.y = 0.12;
  const lowerMast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 2.4, 8), lampPoleMat);
  lowerMast.position.y = 1.3;
  const upperMast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 5.2, 8), lampPoleMat);
  upperMast.position.y = 5.05;
  upperMast.castShadow = true;

  // High main-highway arm (+X)
  const rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.048, 1.55, 6), lampPoleMat);
  rightArm.position.set(0.7, 7.62, 0);
  rightArm.rotation.z = -1.35;
  const rightHead = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.09, 0.24), lampPoleMat);
  rightHead.position.set(1.48, 7.8, 0);
  const rightLens = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.04, 0.18), lampGlowMat);
  rightLens.position.set(1.48, 7.75, 0);

  // Slightly lower parking-bay arm (-X) matching image_3a4552f3
  const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.048, 1.45, 6), lampPoleMat);
  leftArm.position.set(-0.66, 6.55, 0);
  leftArm.rotation.z = 1.32;
  const leftHead = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.09, 0.24), lampPoleMat);
  leftHead.position.set(-1.38, 6.72, 0);
  const leftLens = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.04, 0.18), lampGlowMat);
  leftLens.position.set(-1.38, 6.67, 0);

  g.add(base, lowerMast, upperMast, rightArm, rightHead, rightLens, leftArm, leftHead, leftLens);
  twinLampProto = bakeAndMergeGroup(g);
  return twinLampProto.clone(true);
}

function getBlueTrashBinProto(): THREE.Group {
  if (blueBinProto) return blueBinProto.clone(true);
  const g = new THREE.Group();

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.85, 10), binBlueMat);
  body.position.y = 0.43;
  body.castShadow = true;
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.29, 0.1, 10), binBlueMat);
  lid.position.y = 0.89;
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.08), steelRailMat);
  handle.position.y = 0.96;

  g.add(body, lid, handle);
  blueBinProto = bakeAndMergeGroup(g);
  return blueBinProto.clone(true);
}

function getGrassTuftProto(variant: 0 | 1): THREE.Group {
  if (variant === 0 && grassTuftProtoA) return grassTuftProtoA.clone(true);
  if (variant === 1 && grassTuftProtoB) return grassTuftProtoB.clone(true);

  const g = new THREE.Group();
  const mats = [grassBladeBrightMat, grassBladeMidMat, grassBladeOliveMat];
  const mat = mats[variant === 0 ? 0 : 1];
  const bladeCount = variant === 0 ? 7 : 5;

  for (let i = 0; i < bladeCount; i++) {
    const angle = (i / bladeCount) * Math.PI * 2 + variant * 0.4;
    const h = 0.34 + ((i * 19) % 5) * 0.08;
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.11, h, 4), i % 2 === 0 ? mat : mats[2]);
    blade.position.set(Math.cos(angle) * 0.18, h * 0.45, Math.sin(angle) * 0.18);
    blade.rotation.z = Math.cos(angle) * -0.28;
    blade.rotation.x = Math.sin(angle) * 0.28;
    g.add(blade);
  }

  // Low grass ground cushion at base
  const tuftBase = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), mats[variant === 0 ? 1 : 2]);
  tuftBase.scale.set(1.25, 0.42, 1.25);
  tuftBase.position.y = 0.12;
  g.add(tuftBase);

  const baked = bakeAndMergeGroup(g);
  if (variant === 0) grassTuftProtoA = baked;
  else grassTuftProtoB = baked;
  return baked.clone(true);
}

function getParkedCarProto(colorHex: number): THREE.Group {
  const cached = parkedCarProtos.get(colorHex);
  if (cached) return cached.clone(true);

  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.28,
    metalness: 0.45,
  });

  // Lower chassis
  const lower = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.56, 4.12), bodyMat);
  lower.position.y = 0.52;
  lower.castShadow = true;
  lower.receiveShadow = true;

  // Cabin greenhouse
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.52, 2.15), bodyMat);
  cabin.position.set(0, 1.02, -0.1);
  cabin.castShadow = true;

  // Dark tinted front/rear/side glass windows
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.42, 2.2), carGlassMat);
  windshield.position.set(0, 1.01, -0.1);
  const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.36, 1.85), carGlassMat);
  sideGlass.position.set(0, 1.01, -0.1);

  // Dark bumpers
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.16, 0.14), carTireMat);
  frontBumper.position.set(0, 0.34, -2.07);
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.16, 0.14), carTireMat);
  rearBumper.position.set(0, 0.34, 2.07);

  // Headlights & Taillights
  [-0.64, 0.64].forEach((lx) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.06), carHeadlightMat);
    hl.position.set(lx, 0.56, -2.07);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.06), carTaillightMat);
    tl.position.set(lx, 0.56, 2.07);
    g.add(hl, tl);
  });

  // 4 Wheels + alloy hubs
  const wheelGeo = new THREE.CylinderGeometry(0.31, 0.31, 0.22, 12);
  const rimGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.24, 10);
  [
    [-0.86, -1.26],
    [0.86, -1.26],
    [-0.86, 1.26],
    [0.86, 1.26],
  ].forEach(([wx, wz]) => {
    const wheel = new THREE.Mesh(wheelGeo, carTireMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(wx, 0.31, wz);
    const rim = new THREE.Mesh(rimGeo, carRimMat);
    rim.rotation.z = Math.PI / 2;
    rim.position.set(wx, 0.31, wz);
    g.add(wheel, rim);
  });

  g.add(lower, cabin, windshield, sideGlass, frontBumper, rearBumper);
  const baked = bakeAndMergeGroup(g);
  parkedCarProtos.set(colorHex, baked);
  return baked.clone(true);
}

// --- Custom Curved Terrain / Sidewalk / Cliff Mesh Builders ---

/**
 * Creates a subdivided horizontal slab spanning X in [minX, maxX], Y in [bottomY, topY], Z in [-22, 22]
 * so every longitudinal ribbon conforms tightly to roadCenterXAt & terrainHeightAt.
 */
function createConformedStripGeo(
  minX: number,
  maxX: number,
  bottomY: number,
  topY: number,
  segCenterZ: number,
  centerCurveX: number,
  centerTerrainY: number,
  zSegments = 22
): THREE.BoxGeometry {
  const width = maxX - minX;
  const height = topY - bottomY;
  const geo = new THREE.BoxGeometry(width, height, SEGMENT_LENGTH, 1, 1, zSegments);
  geo.translate((minX + maxX) * 0.5, (bottomY + topY) * 0.5, 0);
  conformCurveGeometry(geo, segCenterZ, centerCurveX, centerTerrainY);
  return geo;
}

/**
 * Generates a curved variable-width coastal sidewalk + seawall skirt spanning Z in [-22, 22],
 * widening smoothly from normal seawall (-10.2) out to -16.4 around mini parking bays.
 */
function buildSeawallWalkAndCliff(
  hasParkingBay: boolean,
  hasHeadland: boolean,
  segCenterZ: number,
  centerCurveX: number,
  centerTerrainY: number
): { walkMesh: THREE.Mesh; sillMesh: THREE.Mesh; cliffMesh: THREE.Mesh; outerXAtZ: (bz: number) => number } {
  ensureMaterials();
  const zSteps = 22;

  const outerXAtZ = (bz: number): number => {
    if (!hasParkingBay) return -10.2;
    const tIn = THREE.MathUtils.smoothstep(bz, -21.5, -15.5);
    const tOut = 1 - THREE.MathUtils.smoothstep(bz, 15.5, 21.5);
    return THREE.MathUtils.lerp(-10.2, -16.4, tIn * tOut);
  };

  // 1. Top Grey Stone Sidewalk Deck (-5.02 .. outerXAtZ(bz), y = -0.12 .. +0.16)
  const vertsZ = zSteps + 1;
  const walkPos = new Float32Array(vertsZ * 2 * 3);
  const walkUv = new Float32Array(vertsZ * 2 * 2);
  const walkIdx: number[] = [];

  for (let iz = 0; iz <= zSteps; iz++) {
    const v = iz / zSteps;
    const bz = -SEGMENT_LENGTH / 2 + v * SEGMENT_LENGTH;
    const outerX = outerXAtZ(bz);
    const innerX = -5.02;

    const pOut = (iz * 2) * 3;
    walkPos[pOut] = outerX;
    walkPos[pOut + 1] = 0.16;
    walkPos[pOut + 2] = bz;

    const pIn = (iz * 2 + 1) * 3;
    walkPos[pIn] = innerX;
    walkPos[pIn + 1] = 0.16;
    walkPos[pIn + 2] = bz;

    walkUv[iz * 4] = 0;
    walkUv[iz * 4 + 1] = v;
    walkUv[iz * 4 + 2] = (innerX - outerX) / 5.2;
    walkUv[iz * 4 + 3] = v;
  }
  for (let iz = 0; iz < zSteps; iz++) {
    const a = iz * 2;
    const b = a + 1;
    const c = a + 3;
    const d = a + 2;
    walkIdx.push(a, d, b);
    walkIdx.push(b, d, c);
  }
  const walkGeo = new THREE.BufferGeometry();
  walkGeo.setAttribute('position', new THREE.BufferAttribute(walkPos, 3));
  walkGeo.setAttribute('uv', new THREE.BufferAttribute(walkUv, 2));
  walkGeo.setIndex(walkIdx);
  conformCurveGeometry(walkGeo, segCenterZ, centerCurveX, centerTerrainY);
  const walkMesh = new THREE.Mesh(walkGeo, greyPaverMat!);
  walkMesh.receiveShadow = true;

  // 2. Concrete Seawall Sill Curb along outer edge (outerX - 0.15 .. outerX + 0.35, y = +0.20 .. -1.2)
  const sillPos = new Float32Array(vertsZ * 4 * 3);
  const sillIdx: number[] = [];
  for (let iz = 0; iz <= zSteps; iz++) {
    const v = iz / zSteps;
    const bz = -SEGMENT_LENGTH / 2 + v * SEGMENT_LENGTH;
    const ox = outerXAtZ(bz);

    const pts = [
      [ox - 0.12, -1.4],
      [ox - 0.12, 0.21],
      [ox + 0.36, 0.21],
      [ox + 0.36, 0.15],
    ];
    for (let k = 0; k < 4; k++) {
      const idx = (iz * 4 + k) * 3;
      sillPos[idx] = pts[k][0];
      sillPos[idx + 1] = pts[k][1];
      sillPos[idx + 2] = bz;
    }
  }
  for (let iz = 0; iz < zSteps; iz++) {
    for (let k = 0; k < 3; k++) {
      const a = iz * 4 + k;
      const b = a + 1;
      const c = (iz + 1) * 4 + k + 1;
      const d = (iz + 1) * 4 + k;
      sillIdx.push(a, d, b);
      sillIdx.push(b, d, c);
    }
  }
  const sillGeo = new THREE.BufferGeometry();
  sillGeo.setAttribute('position', new THREE.BufferAttribute(sillPos, 3));
  sillGeo.setIndex(sillIdx);
  conformCurveGeometry(sillGeo, segCenterZ, centerCurveX, centerTerrainY);
  const sillMesh = new THREE.Mesh(sillGeo, copingConcreteMat);
  sillMesh.receiveShadow = true;

  // 3. Rugged Coastal Sandstone Cliff Skirt plunging down to the Mediterranean Sea (y = -5.8 below SEA_LEVEL)
  const cliffProfilePts = 5;
  const cliffPos = new Float32Array(vertsZ * cliffProfilePts * 3);
  const cliffIdx: number[] = [];
  for (let iz = 0; iz <= zSteps; iz++) {
    const v = iz / zSteps;
    const bz = -SEGMENT_LENGTH / 2 + v * SEGMENT_LENGTH;
    const ox = outerXAtZ(bz);
    const wave = Math.sin(bz * 0.32 + segCenterZ * 0.1) * 1.1;
    const headlandBoost = hasHeadland
      ? Math.sin(v * Math.PI) * 5.8
      : 0;

    const pts = [
      [ox + 0.05, -0.35],
      [ox - 2.6 - headlandBoost * 0.35, -1.65 + wave * 0.25],
      [ox - 6.8 - headlandBoost * 0.85, -3.05 + wave * 0.35],
      [ox - 11.4 - headlandBoost, -4.65],
      [ox - 15.5 - headlandBoost * 1.1, -6.5],
    ];
    for (let k = 0; k < cliffProfilePts; k++) {
      const idx = (iz * cliffProfilePts + k) * 3;
      cliffPos[idx] = pts[k][0];
      cliffPos[idx + 1] = pts[k][1];
      cliffPos[idx + 2] = bz;
    }
  }
  for (let iz = 0; iz < zSteps; iz++) {
    for (let k = 0; k < cliffProfilePts - 1; k++) {
      const a = iz * cliffProfilePts + k;
      const b = a + 1;
      const c = (iz + 1) * cliffProfilePts + k + 1;
      const d = (iz + 1) * cliffProfilePts + k;
      // Outer edge is smaller X (index k+1), inner top is k -> face +Y/+X upward
      cliffIdx.push(a, b, d);
      cliffIdx.push(b, c, d);
    }
  }
  const cliffGeo = new THREE.BufferGeometry();
  cliffGeo.setAttribute('position', new THREE.BufferAttribute(cliffPos, 3));
  cliffGeo.setIndex(cliffIdx);
  conformCurveGeometry(cliffGeo, segCenterZ, centerCurveX, centerTerrainY);
  const cliffMesh = new THREE.Mesh(cliffGeo, cliffRockMat);
  cliffMesh.receiveShadow = true;

  return { walkMesh, sillMesh, cliffMesh, outerXAtZ };
}

/**
 * Generates the right-side (+X) undulating green grass meadow hillside
 * ("une petite forêt de gazon, pas des arbres") rising smoothly behind the retaining wall.
 */
function buildRightGrassHillside(
  segCenterZ: number,
  centerCurveX: number,
  centerTerrainY: number
): THREE.Mesh {
  ensureMaterials();
  const xCols = 10;
  const zSteps = 22;
  const vertsX = xCols + 1;
  const vertsZ = zSteps + 1;

  const pos = new Float32Array(vertsX * vertsZ * 3);
  const uv = new Float32Array(vertsX * vertsZ * 2);
  const idx: number[] = [];

  for (let iz = 0; iz <= zSteps; iz++) {
    const v = iz / zSteps;
    const bz = -SEGMENT_LENGTH / 2 + v * SEGMENT_LENGTH;
    const wz = segCenterZ + bz;

    for (let ix = 0; ix <= xCols; ix++) {
      const u = ix / xCols;
      const lx = 7.75 + u * 48.0; // +7.75m (just behind retaining wall) to +55.75m

      // Rolling natural grass slope (matches world Z seamlessly across segment seams)
      const baseSlope = Math.pow(u, 1.15) * 9.8 + 0.55;
      const mound =
        (Math.sin(wz * 0.095 + u * 3.1) * 0.85 +
          Math.cos(wz * 0.055 - u * 4.4) * 0.72) *
        THREE.MathUtils.smoothstep(u, 0.05, 0.45);

      const pIdx = (iz * vertsX + ix) * 3;
      pos[pIdx] = lx;
      pos[pIdx + 1] = baseSlope + mound;
      pos[pIdx + 2] = bz;

      const uIdx = (iz * vertsX + ix) * 2;
      uv[uIdx] = u * 4.0;
      uv[uIdx + 1] = v * 3.5;
    }
  }

  for (let iz = 0; iz < zSteps; iz++) {
    for (let ix = 0; ix < xCols; ix++) {
      const a = iz * vertsX + ix;
      const b = a + 1;
      const c = (iz + 1) * vertsX + ix + 1;
      const d = (iz + 1) * vertsX + ix;
      idx.push(a, d, b);
      idx.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  conformCurveGeometry(geo, segCenterZ, centerCurveX, centerTerrainY);

  const mesh = new THREE.Mesh(geo, grassMeadowMat!);
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Builds one 44m segment of Route du Littoral ("la Corniche" between Sablettes & Salamandre):
 * - Sweeping S-curves & rolling coastal hills/dips
 * - White-bordered red-and-white cobblestone tactile shoulder strip
 * - Grey stone-block seawall sidewalk + red-and-white curb + square stone pillars + double steel rails
 * - Scenic mini seaside parking overlooks with curbed divider island, twin lamp, chevron markings & parked cars
 * - Rocky Mediterranean coastline below left cliff & lush grass meadow hillside (NO trees) on the right
 * - Monumental "صلامندر" entry plaque at localSeg === 11 right before entering Salamandre
 */
export function buildCornicheRoadScenery(container: THREE.Group, segIndex: number) {
  ensureMaterials();
  const segCenterZ = -segIndex * SEGMENT_LENGTH;
  const centerCurveX = roadCenterXAt(segCenterZ);
  const centerTerrainY = terrainHeightAt(segCenterZ);
  const localSeg = getCornicheLocalSeg(segIndex);

  // 4 scenic seaside parking overlooks along the extended 528m curvy coastal road
  const hasParkingBay =
    localSeg === 1 || localSeg === 4 || localSeg === 7 || localSeg === 10;
  // Dramatic rocky coastal headlands jutting out on middle curves (image_8762da9b)
  const hasHeadland =
    localSeg === 2 || localSeg === 3 || localSeg === 8 || localSeg === 9;

  // 1. Tactile white-bordered red-and-white cobblestone shoulder strip along left lane edge (image_d120f330)
  const tactileStrip = new THREE.Mesh(
    createConformedStripGeo(-4.52, -4.12, -0.01, 0.024, segCenterZ, centerCurveX, centerTerrainY),
    tactileMedianMat!
  );
  tactileStrip.receiveShadow = true;
  container.add(tactileStrip);

  // 2. Left Red-and-White Painted Road Curb (-4.70 .. -5.02)
  // On parking segments, leave the center bay cutout clean for the divider island transition
  const leftCurb = new THREE.Mesh(
    createConformedStripGeo(-5.02, -4.70, -0.14, 0.17, segCenterZ, centerCurveX, centerTerrainY),
    rwCurbMat!
  );
  leftCurb.receiveShadow = true;
  container.add(leftCurb);

  // 3. Left Grey Stone-Block Sidewalk + Seawall Coping Sill + Rugged Cliff Drop
  const { walkMesh, sillMesh, cliffMesh, outerXAtZ } = buildSeawallWalkAndCliff(
    hasParkingBay,
    hasHeadland,
    segCenterZ,
    centerCurveX,
    centerTerrainY
  );
  container.add(walkMesh, sillMesh, cliffMesh);

  // Rocky sea-stack boulders at cliff foot on headland segments
  if (hasHeadland) {
    for (let r = 0; r < 5; r++) {
      const bz = -14 + r * 7.2;
      const rx = outerXAtZ(bz) - 9.0 - (r % 2) * 3.5;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(2.3 + (r % 3) * 0.7, 1), cliffDarkRockMat);
      rock.scale.set(1.5, 0.75, 1.8);
      const wyBase = SEA_LEVEL - terrainHeightAt(segCenterZ + bz) + 0.45;
      placeOnCornicheCurve(rock, rx, wyBase, bz, segCenterZ, centerCurveX, centerTerrainY, r * 1.1);
      container.add(rock);
    }
  }

  // 4. Mini Seaside Parking Bay (-X, localSeg === 1 || 4, matching image_3a4552f3.png)
  if (hasParkingBay) {
    // Painted dark asphalt turnout pad sitting cleanly flush above sidewalk (-5.90 .. -15.80)
    const padGeo = createConformedStripGeo(
      -15.6,
      -5.95,
      -0.02,
      0.172,
      segCenterZ,
      centerCurveX,
      centerTerrainY,
      16
    );
    padGeo.dispose();

    const pBox = new THREE.BoxGeometry(9.65, 0.19, 32.4, 1, 1, 16);
    pBox.translate(-10.8, 0.08, 0);
    conformCurveGeometry(pBox, segCenterZ, centerCurveX, centerTerrainY);
    const parkingPad = new THREE.Mesh(pBox, parkingAsphaltMat!);
    parkingPad.receiveShadow = true;
    container.add(parkingPad);

    // Red-and-white curbed divider concrete island (-4.70 .. -6.15, Z in [-13.5 .. +13.5])
    const islandGeo = new THREE.BoxGeometry(1.45, 0.24, 27.0, 1, 1, 14);
    islandGeo.translate(-5.42, 0.12, 0);
    conformCurveGeometry(islandGeo, segCenterZ, centerCurveX, centerTerrainY);
    const islandMesh = new THREE.Mesh(islandGeo, greyPaverMat!);
    islandMesh.receiveShadow = true;
    islandMesh.castShadow = true;
    container.add(islandMesh);

    // Island outer red-and-white curb edge & rounded end caps
    const islandOuterCurbGeo = new THREE.BoxGeometry(0.24, 0.26, 27.2, 1, 1, 14);
    islandOuterCurbGeo.translate(-6.12, 0.13, 0);
    conformCurveGeometry(islandOuterCurbGeo, segCenterZ, centerCurveX, centerTerrainY);
    container.add(new THREE.Mesh(islandOuterCurbGeo, rwCurbMat!));

    [-13.5, 13.5].forEach((endZ) => {
      const noseCap = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.74, 0.26, 12), rwCurbMat!);
      placeOnCornicheCurve(noseCap, -5.42, 0.13, endZ, segCenterZ, centerCurveX, centerTerrainY);
      container.add(noseCap);
    });

    // Twin-arm coastal streetlamp standing at island entrance/nose (+12.2 and -12.2)
    [12.0, -12.0].forEach((lz) => {
      const twin = getTwinLampProto();
      placeOnCornicheCurve(twin, -5.42, 0.24, lz, segCenterZ, centerCurveX, centerTerrainY);
      container.add(twin);
    });

    // Blue seaside trash bin on parking curb (image_3a4552f3)
    const bin = getBlueTrashBinProto();
    placeOnCornicheCurve(bin, -15.85, 0.21, -2.5, segCenterZ, centerCurveX, centerTerrainY);
    container.add(bin);

    // 3 Parked coastal cars inside bays
    const carConfigs = [
      { color: 0xfacc15, latX: -12.4, bz: -7.5, rot: 0.25 }, // Algerian yellow taxi
      { color: 0xe2e8f0, latX: -12.6, bz: -1.5, rot: 0.22 }, // White/silver hatchback
      { color: 0x3b82f6, latX: -12.5, bz: 6.5, rot: -0.18 }, // Ocean blue hatchback
    ];
    carConfigs.forEach((cfg) => {
      const car = getParkedCarProto(cfg.color);
      placeOnCornicheCurve(
        car,
        cfg.latX,
        0.17,
        cfg.bz,
        segCenterZ,
        centerCurveX,
        centerTerrainY,
        cfg.rot
      );
      container.add(car);
    });
  }

  // 5. Seawall Quarry-Stone Pillars + Double Steel Rails (image_ae6fd3f1.png, image_f2a4f4dc.png)
  // 8 evenly spaced pillars at bz = -19.25, -13.75, ... +19.25 (5.5m apart, spanning seamlessly across segments)
  const pillarCount = 8;
  const pillarStep = SEGMENT_LENGTH / pillarCount; // 5.5m
  const pillarCoords: { bz: number; lx: number }[] = [];
  for (let k = 0; k < pillarCount; k++) {
    const bz = -SEGMENT_LENGTH / 2 + pillarStep * (k + 0.5);
    const lx = outerXAtZ(bz) + 0.12;
    pillarCoords.push({ bz, lx });

    const pillar = getStonePillarProto();
    placeOnCornicheCurve(pillar, lx, 0.19, bz, segCenterZ, centerCurveX, centerTerrainY);
    container.add(pillar);
  }

  // Connect consecutive pillars (and wrap 1 step forward to -24.75 so segment boundaries never miss a rail)
  const boundaryPrevBz = -SEGMENT_LENGTH / 2 - pillarStep * 0.5; // -24.75
  const seamStartLx = -10.08; // outerXAtZ at segment boundary is always -10.2 + 0.12
  const allRailNodes = [
    { bz: boundaryPrevBz, lx: seamStartLx },
    ...pillarCoords,
  ];

  for (let k = 0; k < allRailNodes.length - 1; k++) {
    const n0 = allRailNodes[k];
    const n1 = allRailNodes[k + 1];
    const p0 = curveWorldLocalPoint(n0.lx, 0.19, n0.bz, segCenterZ, centerCurveX, centerTerrainY);
    const p1 = curveWorldLocalPoint(n1.lx, 0.19, n1.bz, segCenterZ, centerCurveX, centerTerrainY);

    const dist = p0.distanceTo(p1);
    const spanLen = Math.max(0.2, dist - 0.58); // fit snugly between square masonry shafts

    [0.44, 0.78].forEach((railH) => {
      const railGeo = new THREE.CylinderGeometry(0.036, 0.036, spanLen, 6);
      railGeo.rotateX(Math.PI / 2); // orient along Z for lookAt
      const rail = new THREE.Mesh(railGeo, steelRailMat);
      rail.position.copy(p0).lerp(p1, 0.5);
      rail.position.y += railH;
      const target = p1.clone();
      target.y += railH;
      rail.lookAt(target);
      container.add(rail);
    });
  }

  // 6. Slender Single-Arm Coastal Streetlights on Left Seawall & Right Sidewalk
  [-11.0, 11.0].forEach((lz) => {
    if (!hasParkingBay) {
      const lampL = getSingleLampProto();
      placeOnCornicheCurve(
        lampL,
        outerXAtZ(lz) + 0.72,
        0.16,
        lz,
        segCenterZ,
        centerCurveX,
        centerTerrainY,
        0
      );
      container.add(lampL);
    }
    const lampR = getSingleLampProto();
    placeOnCornicheCurve(lampR, 6.75, 0.16, lz + 2.5, segCenterZ, centerCurveX, centerTerrainY, Math.PI);
    container.add(lampR);
  });

  // 7. Right Side (+X): Curb, Grey Stone Sidewalk, Sandstone Retaining Wall, and Lush Grass Forest (NO TREES!)
  const rightCurb = new THREE.Mesh(
    createConformedStripGeo(4.70, 5.02, -0.14, 0.17, segCenterZ, centerCurveX, centerTerrainY),
    rwCurbMat!
  );
  rightCurb.receiveShadow = true;

  const rightWalk = new THREE.Mesh(
    createConformedStripGeo(5.02, 7.42, -0.12, 0.16, segCenterZ, centerCurveX, centerTerrainY),
    greyPaverMat!
  );
  rightWalk.receiveShadow = true;

  const retWall = new THREE.Mesh(
    createConformedStripGeo(7.42, 7.92, -0.1, 1.18, segCenterZ, centerCurveX, centerTerrainY),
    retainingWallMat!
  );
  retWall.castShadow = true;
  retWall.receiveShadow = true;

  const wallCap = new THREE.Mesh(
    createConformedStripGeo(7.36, 7.98, 1.18, 1.32, segCenterZ, centerCurveX, centerTerrainY),
    copingConcreteMat
  );

  const grassHill = buildRightGrassHillside(segCenterZ, centerCurveX, centerTerrainY);

  container.add(rightCurb, rightWalk, retWall, wallCap, grassHill);

  // Dense lush wild grass tufts & meadow cushion mounds along the right grass hillside ("petite forêt de gazon, pas des arbres")
  const grassTuftsGroup = new THREE.Group();
  for (let gIdx = 0; gIdx < 24; gIdx++) {
    const bz = -20.5 + (gIdx / 24) * 41.5;
    const u = ((gIdx * 37 + localSeg * 13) % 100) / 100;
    const lx = 8.8 + u * 26.0;
    const wz = segCenterZ + bz;
    const uSlope = (lx - 7.75) / 48.0;
    const hillLocalY =
      Math.pow(uSlope, 1.15) * 9.8 +
      0.55 +
      (Math.sin(wz * 0.095 + uSlope * 3.1) * 0.85 +
        Math.cos(wz * 0.055 - uSlope * 4.4) * 0.72) *
        THREE.MathUtils.smoothstep(uSlope, 0.05, 0.45);

    const tuft = getGrassTuftProto(gIdx % 2 === 0 ? 0 : 1);
    const sc = 0.85 + ((gIdx * 17) % 7) * 0.12;
    tuft.scale.set(sc, sc * (0.9 + (gIdx % 3) * 0.18), sc);
    placeOnCornicheCurve(
      tuft,
      lx,
      hillLocalY - 0.05,
      bz,
      segCenterZ,
      centerCurveX,
      centerTerrainY,
      gIdx * 0.9
    );
    grassTuftsGroup.add(tuft);
  }
  container.add(grassTuftsGroup);

  // 8. End of Route du Littoral (localSeg === 11): Salamandre Welcome Plaque ("صلامندر") right before entering Salamandre!
  if (localSeg === 11) {
    const plaque = createSalamandreEntryPlaque();
    placeOnCornicheCurve(
      plaque,
      -7.45,
      0.16,
      -17.0,
      segCenterZ,
      centerCurveX,
      centerTerrainY,
      0.26
    );
    container.add(plaque);
  }
}

export function disposeCornicheRoadCache() {
  const disposeGroup = (g: THREE.Group | null) => {
    if (!g) return;
    g.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).geometry.dispose();
      }
    });
  };

  disposeGroup(stonePillarProto);
  stonePillarProto = null;
  disposeGroup(singleLampProto);
  singleLampProto = null;
  disposeGroup(twinLampProto);
  twinLampProto = null;
  disposeGroup(blueBinProto);
  blueBinProto = null;
  disposeGroup(grassTuftProtoA);
  grassTuftProtoA = null;
  disposeGroup(grassTuftProtoB);
  grassTuftProtoB = null;
  parkedCarProtos.forEach(disposeGroup);
  parkedCarProtos.clear();

  [
    greyPaverTex,
    greyPaverNorm,
    stonePillarTex,
    retainingWallTex,
    rwCurbTex,
    tactileMedianTex,
    parkingAsphaltTex,
    grassMeadowTex,
  ].forEach((t) => t?.dispose());
  greyPaverTex = null;
  greyPaverNorm = null;
  stonePillarTex = null;
  retainingWallTex = null;
  rwCurbTex = null;
  tactileMedianTex = null;
  parkingAsphaltTex = null;
  grassMeadowTex = null;

  [
    greyPaverMat,
    stonePillarMat,
    retainingWallMat,
    rwCurbMat,
    tactileMedianMat,
    parkingAsphaltMat,
    grassMeadowMat,
  ].forEach((m) => m?.dispose());
  greyPaverMat = null;
  stonePillarMat = null;
  retainingWallMat = null;
  rwCurbMat = null;
  tactileMedianMat = null;
  parkingAsphaltMat = null;
  grassMeadowMat = null;
}
