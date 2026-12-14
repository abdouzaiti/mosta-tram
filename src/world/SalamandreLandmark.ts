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

// --- Rond-Point du Bateau (Salamandre Ship Roundabout) caches ---
let boatRondPointProto: THREE.Group | null = null;
let mosaicPoolTex: THREE.CanvasTexture | null = null;
let shipWoodTex: THREE.CanvasTexture | null = null;
let shipWoodMat: THREE.MeshStandardMaterial | null = null;
let mosaicRimMat: THREE.MeshStandardMaterial | null = null;
let mastFlagMat: THREE.MeshStandardMaterial | null = null;

const rpCurbRedMat = new THREE.MeshStandardMaterial({ color: 0xc81e1e, roughness: 0.72 });
const rpCurbWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.72 });
const rpTerracottaMat = new THREE.MeshStandardMaterial({ color: 0xb97435, roughness: 0.88 });
const rpStoneWallMat = new THREE.MeshStandardMaterial({ color: 0xc5b293, roughness: 0.9 });
const rpGrassMat = new THREE.MeshStandardMaterial({ color: 0x3b6e28, roughness: 0.92 });
const rpDarkWoodMat = new THREE.MeshStandardMaterial({ color: 0x3f2010, roughness: 0.78 });
const rpFurledSailMat = new THREE.MeshStandardMaterial({ color: 0xeae2cf, roughness: 0.85 });
const rpRiggingMat = new THREE.MeshStandardMaterial({
  color: 0x1e293b,
  roughness: 0.65,
  metalness: 0.35,
});
const rpWaterMat = new THREE.MeshStandardMaterial({
  color: 0x2299dd,
  emissive: 0x0369a1,
  emissiveIntensity: 0.55,
  roughness: 0.14,
  metalness: 0.22,
});
const rpSprayMat = new THREE.MeshStandardMaterial({
  color: 0xf8fafc,
  emissive: 0xe0f2fe,
  emissiveIntensity: 0.65,
  roughness: 0.35,
  transparent: true,
  opacity: 0.86,
});

function ensureBoatRondPointAssets() {
  if (!mosaicPoolTex) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(0, 0, 256, 128);
    const tile = 16;
    const blues = ['#1e40af', '#2563eb', '#3b82f6', '#1d4ed8', '#60a5fa', '#e0f2fe'];
    for (let y = 0; y < 128; y += tile) {
      for (let x = 0; x < 256; x += tile) {
        const pick = (x * 7 + y * 13) % 11 === 0 ? 5 : ((x / tile + y / tile * 3) % 5);
        ctx.fillStyle = blues[pick];
        ctx.fillRect(x + 1, y + 1, tile - 2, tile - 2);
      }
    }
    mosaicPoolTex = new THREE.CanvasTexture(c);
    mosaicPoolTex.colorSpace = THREE.SRGBColorSpace;
    mosaicPoolTex.wrapS = THREE.RepeatWrapping;
    mosaicPoolTex.wrapT = THREE.RepeatWrapping;
    mosaicPoolTex.repeat.set(6, 1);
    mosaicPoolTex.anisotropy = 4;
    mosaicRimMat = new THREE.MeshStandardMaterial({
      map: mosaicPoolTex,
      roughness: 0.35,
      metalness: 0.08,
    });
  }

  if (!shipWoodTex) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#7c3f1d';
    ctx.fillRect(0, 0, 256, 256);
    const plankShades = ['#7c3f1d', '#8b4923', '#6e3618', '#965128'];
    for (let p = 0; p < 16; p++) {
      ctx.fillStyle = plankShades[p % plankShades.length];
      ctx.fillRect(0, p * 16 + 1, 256, 14);
      ctx.fillStyle = 'rgba(30, 14, 5, 0.45)';
      ctx.fillRect(0, p * 16, 256, 2);
    }
    shipWoodTex = new THREE.CanvasTexture(c);
    shipWoodTex.colorSpace = THREE.SRGBColorSpace;
    shipWoodTex.wrapS = THREE.RepeatWrapping;
    shipWoodTex.wrapT = THREE.RepeatWrapping;
    shipWoodTex.anisotropy = 4;
    shipWoodMat = new THREE.MeshStandardMaterial({
      map: shipWoodTex,
      roughness: 0.72,
      metalness: 0.05,
    });
  }

  if (!mastFlagMat) {
    mastFlagMat = new THREE.MeshStandardMaterial({
      map: textureLibrary.getAlgerianStreetFlagTexture(),
      roughness: 0.7,
      side: THREE.DoubleSide,
    });
  }
}

// --- Delizia Pizza & Salamandre Corniche Buildings caches ---
let deliziaProto: THREE.Group | null = null;
const cornicheAptProtos: Map<string, THREE.Group> = new Map();
let alleyGroundGeo: THREE.BoxGeometry | null = null;

let deliziaLogoTex: THREE.CanvasTexture | null = null;
let deliziaLogoMat: THREE.MeshStandardMaterial | null = null;
let walnutPlankTex: THREE.CanvasTexture | null = null;
let walnutPlankMat: THREE.MeshStandardMaterial | null = null;
let slateRoofTex: THREE.CanvasTexture | null = null;
let slateRoofMat: THREE.MeshStandardMaterial | null = null;
let steelShutterTex: THREE.CanvasTexture | null = null;
let steelShutterMat: THREE.MeshStandardMaterial | null = null;
let interiorStairTex: THREE.CanvasTexture | null = null;
let interiorStairMat: THREE.MeshStandardMaterial | null = null;
let panamaSignTex: THREE.CanvasTexture | null = null;
let panamaSignMat: THREE.MeshStandardMaterial | null = null;
const cafeSignTextures: THREE.CanvasTexture[] = [];
const cafeSignMaterials: THREE.MeshStandardMaterial[] = [];

const corniceSandyMat = new THREE.MeshStandardMaterial({
  color: 0xdcb88c,
  normalMap: stuccoNormal,
  normalScale: wallNormalScale,
  roughness: 0.87,
});
const corniceOchreMat = new THREE.MeshStandardMaterial({
  color: 0xd2a46f,
  normalMap: stuccoNormal,
  normalScale: wallNormalScale,
  roughness: 0.88,
});
const corniceCreamMat = new THREE.MeshStandardMaterial({
  color: 0xe6d5bc,
  normalMap: stuccoNormal,
  normalScale: wallNormalScale,
  roughness: 0.84,
});
const corniceWhiteTerraceMat = new THREE.MeshStandardMaterial({
  color: 0xf1f5f9,
  normalMap: stuccoNormal,
  normalScale: wallNormalScale,
  roughness: 0.78,
});
const corniceDarkPodiumMat = new THREE.MeshStandardMaterial({
  color: 0x262322,
  roughness: 0.74,
  metalness: 0.14,
});
const corniceTealLoggiaMat = new THREE.MeshStandardMaterial({
  color: 0x136f7d,
  roughness: 0.42,
  metalness: 0.32,
});
const cornicePinkCafeMat = new THREE.MeshStandardMaterial({
  color: 0xdb2777,
  roughness: 0.62,
});
const corniceYellowCafeMat = new THREE.MeshStandardMaterial({
  color: 0xfacc15,
  roughness: 0.52,
});
const corniceRedParasolMat = new THREE.MeshStandardMaterial({
  color: 0x991b1b,
  roughness: 0.72,
  side: THREE.DoubleSide,
});
const corniceAmberCafeMat = new THREE.MeshStandardMaterial({
  color: 0xea580c,
  roughness: 0.62,
});
const corniceBlueCarpetMat = new THREE.MeshStandardMaterial({
  color: 0x1d4ed8,
  roughness: 0.9,
});
const corniceChromeMat = new THREE.MeshStandardMaterial({
  color: 0xe2e8f0,
  roughness: 0.2,
  metalness: 0.9,
});
const corniceBronzeMat = new THREE.MeshStandardMaterial({
  color: 0x3b2619,
  roughness: 0.45,
  metalness: 0.48,
});
const corniceRecessShadowMat = new THREE.MeshStandardMaterial({
  color: 0x453528,
  roughness: 0.95,
});
const corniceWarmGlowMat = new THREE.MeshStandardMaterial({
  color: 0xffedd5,
  emissive: 0xf59e0b,
  emissiveIntensity: 1.9,
});
const corniceGalleryGlassMat = new THREE.MeshPhysicalMaterial({
  color: 0x2a1f16,
  emissive: 0x7c4a15,
  emissiveIntensity: 0.48,
  roughness: 0.12,
  metalness: 0.55,
  clearcoat: 0.9,
});
const corniceAlleyPavingMat = new THREE.MeshStandardMaterial({
  color: 0x36393f,
  roughness: 0.92,
});

function ensureDeliziaAndCornicheAssets() {
  if (!deliziaLogoMat) {
    const size = 1024;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    const cx = size / 2;
    const cy = size / 2;

    // Warm dark-bronze backlit circular background matching Delizia photos
    const discGrad = ctx.createRadialGradient(cx, cy * 0.86, 40, cx, cy, 500);
    discGrad.addColorStop(0, '#3a2417');
    discGrad.addColorStop(0.55, '#261710');
    discGrad.addColorStop(1, '#150c08');
    ctx.fillStyle = discGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, 496, 0, Math.PI * 2);
    ctx.fill();

    // Crisp outer illuminated white rim & bronze ring
    ctx.strokeStyle = '#fefce8';
    ctx.lineWidth = 20;
    ctx.beginPath();
    ctx.arc(cx, cy, 466, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#9a6b3e';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx, cy, 488, 0, Math.PI * 2);
    ctx.stroke();

    // Signature curved white "DELIZIA" text along top-left arc
    const word = 'DELIZIA';
    const startAngle = -Math.PI * 0.98;
    const endAngle = -Math.PI * 0.54;
    ctx.save();
    ctx.font = '900 108px "Inter", "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const textRadius = 328;
    for (let i = 0; i < word.length; i++) {
      const t = i / (word.length - 1);
      const a = startAngle + t * (endAngle - startAngle);
      ctx.save();
      ctx.translate(cx + Math.cos(a) * textRadius, cy + Math.sin(a) * textRadius);
      ctx.rotate(a + Math.PI / 2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fillText(word[i], 4, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(word[i], 0, 0);
      ctx.restore();
    }
    ctx.restore();

    // Stylized rising wood-fire flame crowning the center-right above PIZZA
    ctx.save();
    const flameGrad = ctx.createLinearGradient(cx + 20, 120, cx + 20, 445);
    flameGrad.addColorStop(0, '#fef08a');
    flameGrad.addColorStop(0.38, '#fb923c');
    flameGrad.addColorStop(0.75, '#ef4444');
    flameGrad.addColorStop(1, '#b91c1c');
    ctx.fillStyle = flameGrad;
    ctx.beginPath();
    ctx.moveTo(cx + 25, 118);
    ctx.bezierCurveTo(cx + 125, 235, cx + 118, 365, cx + 18, 430);
    ctx.bezierCurveTo(cx - 88, 375, cx - 70, 235, cx + 25, 118);
    ctx.closePath();
    ctx.fill();

    // Inner bright yellow-cream flame core
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.moveTo(cx + 24, 185);
    ctx.bezierCurveTo(cx + 76, 265, cx + 68, 360, cx + 18, 405);
    ctx.bezierCurveTo(cx - 32, 358, cx - 22, 265, cx + 24, 185);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Bold "PIZZA" centerpiece with Italian red / green / white tricolor letters
    const letters = [
      { ch: 'P', x: 300, color: '#ef4444', edge: '#facc15' },
      { ch: 'I', x: 425, color: '#ea580c', edge: '#fef08a' },
      { ch: 'Z', x: 525, color: '#16a34a', edge: '#ffffff' },
      { ch: 'Z', x: 645, color: '#ffffff', edge: '#cbd5e1' },
      { ch: 'A', x: 775, color: '#dc2626', edge: '#fca5a5' },
    ];
    ctx.save();
    ctx.font = '900 182px "Inter", "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const py = cy + 36;
    letters.forEach(({ ch, x, color, edge }) => {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillText(ch, x + 6, py + 8);
      ctx.lineWidth = 8;
      ctx.strokeStyle = edge;
      ctx.strokeText(ch, x, py);
      ctx.fillStyle = color;
      ctx.fillText(ch, x, py);
    });
    ctx.restore();

    // Crisp "AU FEU DE BOIS" bottom tagline
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '900 58px "Inter", "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillText('AU FEU DE BOIS', cx + 3, cy + 178);
    ctx.fillStyle = '#ef4444';
    ctx.fillText('AU FEU DE BOIS', cx, cy + 174);
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 1.5;
    ctx.strokeText('AU FEU DE BOIS', cx, cy + 174);
    ctx.restore();

    deliziaLogoTex = new THREE.CanvasTexture(c);
    deliziaLogoTex.colorSpace = THREE.SRGBColorSpace;
    deliziaLogoTex.anisotropy = 8;
    deliziaLogoTex.needsUpdate = true;

    deliziaLogoMat = new THREE.MeshStandardMaterial({
      map: deliziaLogoTex,
      roughness: 0.3,
      metalness: 0.12,
      emissive: 0x3b1e0c,
      emissiveMap: deliziaLogoTex,
      emissiveIntensity: 0.65,
    });
  }

  if (!walnutPlankMat) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#734427';
    ctx.fillRect(0, 0, 512, 512);
    const plankCount = 14;
    const ph = 512 / plankCount;
    const tones = ['#7c4a2b', '#875231', '#6b3e22', '#905937', '#754427'];
    for (let i = 0; i < plankCount; i++) {
      ctx.fillStyle = tones[(i * 3) % tones.length];
      ctx.fillRect(0, i * ph + 2, 512, ph - 3);
      // Subtle horizontal grain lines
      ctx.fillStyle = 'rgba(35, 16, 6, 0.16)';
      ctx.fillRect(0, i * ph + ph * 0.45, 512, 2);
      // Plank seam groove
      ctx.fillStyle = 'rgba(24, 12, 5, 0.55)';
      ctx.fillRect(0, i * ph, 512, 3);
    }
    walnutPlankTex = new THREE.CanvasTexture(c);
    walnutPlankTex.colorSpace = THREE.SRGBColorSpace;
    walnutPlankTex.wrapS = THREE.RepeatWrapping;
    walnutPlankTex.wrapT = THREE.RepeatWrapping;
    walnutPlankTex.anisotropy = 4;
    walnutPlankMat = new THREE.MeshStandardMaterial({
      map: walnutPlankTex,
      roughness: 0.68,
      metalness: 0.05,
    });
  }

  if (!slateRoofMat) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#2d292a';
    ctx.fillRect(0, 0, 256, 256);
    for (let r = 0; r < 8; r++) {
      const y = r * 32;
      ctx.fillStyle = r % 2 === 0 ? '#363133' : '#2b2728';
      ctx.fillRect(0, y, 256, 30);
      ctx.fillStyle = '#181617';
      ctx.fillRect(0, y + 28, 256, 4);
      for (let col = 0; col < 8; col++) {
        ctx.fillRect(col * 32 + (r % 2) * 16, y, 2, 30);
      }
    }
    slateRoofTex = new THREE.CanvasTexture(c);
    slateRoofTex.colorSpace = THREE.SRGBColorSpace;
    slateRoofTex.wrapS = THREE.RepeatWrapping;
    slateRoofTex.wrapT = THREE.RepeatWrapping;
    slateRoofTex.repeat.set(6, 2);
    slateRoofMat = new THREE.MeshStandardMaterial({
      map: slateRoofTex,
      roughness: 0.78,
      metalness: 0.08,
    });
  }

  if (!steelShutterMat) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#33373d';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 12) {
      ctx.fillStyle = '#42474f';
      ctx.fillRect(0, y + 2, 256, 8);
      ctx.fillStyle = '#1f2328';
      ctx.fillRect(0, y, 256, 2);
    }
    steelShutterTex = new THREE.CanvasTexture(c);
    steelShutterTex.colorSpace = THREE.SRGBColorSpace;
    steelShutterTex.wrapS = THREE.RepeatWrapping;
    steelShutterTex.wrapT = THREE.RepeatWrapping;
    steelShutterMat = new THREE.MeshStandardMaterial({
      map: steelShutterTex,
      roughness: 0.55,
      metalness: 0.45,
    });
  }

  if (!interiorStairMat) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 512;
    const ctx = c.getContext('2d')!;
    const bg = ctx.createLinearGradient(0, 0, 0, 512);
    bg.addColorStop(0, '#78461e');
    bg.addColorStop(0.55, '#3b200e');
    bg.addColorStop(1, '#120b07');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 512);

    // Warm overhead pendant light glow
    const glow = ctx.createRadialGradient(128, 70, 8, 128, 85, 110);
    glow.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
    glow.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 256, 200);

    // Interior staircase treads receding upward (like Delizia entry photo)
    for (let s = 0; s < 14; s++) {
      const sy = 150 + s * 24;
      const inset = 22 + (14 - s) * 2.2;
      ctx.fillStyle = s % 2 === 0 ? '#5b3a22' : '#734a2d';
      ctx.fillRect(inset, sy, 256 - inset * 2, 16);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(inset, sy, 256 - inset * 2, 2);
    }
    // Chrome stair handrails inside
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(28, 490);
    ctx.lineTo(54, 155);
    ctx.moveTo(228, 490);
    ctx.lineTo(202, 155);
    ctx.stroke();

    interiorStairTex = new THREE.CanvasTexture(c);
    interiorStairTex.colorSpace = THREE.SRGBColorSpace;
    interiorStairMat = new THREE.MeshStandardMaterial({
      map: interiorStairTex,
      roughness: 0.4,
      emissive: 0x6b3e14,
      emissiveMap: interiorStairTex,
      emissiveIntensity: 0.85,
    });
  }

  if (!panamaSignMat) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(8, 8, 496, 112);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(14, 14, 484, 100);

    // Small ice-cream / palm emblem left & right
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.arc(58, 64, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 28px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★', 58, 66);

    ctx.fillStyle = '#1c1917';
    ctx.font = '900 72px "Inter", "Arial Black", sans-serif';
    ctx.fillText('PANAMA', 274, 68);

    panamaSignTex = new THREE.CanvasTexture(c);
    panamaSignTex.colorSpace = THREE.SRGBColorSpace;
    panamaSignMat = new THREE.MeshStandardMaterial({
      map: panamaSignTex,
      roughness: 0.35,
      emissive: 0xca8a04,
      emissiveMap: panamaSignTex,
      emissiveIntensity: 0.45,
    });
  }

  if (cafeSignMaterials.length === 0) {
    const specs = [
      { label: 'CAFÉ LA CORNICHE', bg: '#db2777', fg: '#ffffff' },
      { label: 'BRASSERIE MER', bg: '#0f172a', fg: '#38bdf8' },
      { label: 'GLACIER SALAMANDRE', bg: '#ea580c', fg: '#fef08a' },
    ];
    specs.forEach(({ label, bg, fg }) => {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 128;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 512, 128);
      ctx.strokeStyle = fg;
      ctx.lineWidth = 6;
      ctx.strokeRect(10, 10, 492, 108);
      ctx.fillStyle = fg;
      ctx.font = '900 40px "Inter", "Arial Black", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 256, 66);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      cafeSignTextures.push(tex);
      cafeSignMaterials.push(
        new THREE.MeshStandardMaterial({
          map: tex,
          roughness: 0.4,
          emissive: new THREE.Color(bg),
          emissiveMap: tex,
          emissiveIntensity: 0.3,
        })
      );
    });
  }
}

/**
 * Helper: Adds a realistic 5-to-6 story Algerian coastal sandy-ochre apartment block
 * on top of a Salamandre Corniche commercial podium (y = baseY .. baseY + aptH).
 * Local coords: front facade faces -X at frontX, spanning z in [-lenZ/2 .. +lenZ/2].
 */
function addSalamandreApartmentBlock(
  g: THREE.Group,
  options: {
    frontX: number;
    depthX: number;
    lenZ: number;
    baseY: number;
    floors: number;
    wallMat: THREE.MeshStandardMaterial;
    hasTealLoggia?: boolean;
    hasSunroomTop?: boolean;
    baysZ?: number;
  }
) {
  const {
    frontX,
    depthX,
    lenZ,
    baseY,
    floors,
    wallMat,
    hasTealLoggia = false,
    hasSunroomTop = false,
    baysZ = 4,
  } = options;
  const floorH = 2.68;
  const aptH = floors * floorH;
  const centerX = frontX + depthX * 0.5;

  // 1. White concrete podium terrace parapet dividing commercial ground from residences
  const whiteTerraceWall = new THREE.Mesh(
    new THREE.BoxGeometry(depthX + 0.55, 1.05, lenZ + 0.16),
    corniceWhiteTerraceMat
  );
  whiteTerraceWall.position.set(centerX - 0.1, baseY + 0.42, 0);
  whiteTerraceWall.castShadow = true;
  whiteTerraceWall.receiveShadow = true;
  g.add(whiteTerraceWall);

  // Rooftop / terrace AC & small planter details on the white terrace rim
  for (let i = 0; i < 3; i++) {
    const az = -lenZ * 0.32 + i * (lenZ * 0.32);
    const ac = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.72), corniceWhiteTerraceMat);
    ac.position.set(frontX - 0.16, baseY + 1.15, az);
    g.add(ac);
  }

  // 2. Main Apartment Mass
  const towerStartY = baseY + 0.95;
  const towerBody = new THREE.Mesh(
    new THREE.BoxGeometry(depthX, aptH, lenZ),
    wallMat
  );
  towerBody.position.set(centerX, towerStartY + aptH * 0.5, 0);
  towerBody.castShadow = true;
  towerBody.receiveShadow = true;
  g.add(towerBody);

  // Projecting vertical center stairwell/balcony wing (prominent in Salamandre photos)
  const midWingW = lenZ * 0.42;
  const midWing = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, aptH + 1.1, midWingW),
    wallMat
  );
  midWing.position.set(frontX - 0.28, towerStartY + (aptH + 1.1) * 0.5, lenZ * 0.08);
  midWing.castShadow = true;
  g.add(midWing);

  // 3. Rhythmic grid of recessed loggias, shutters, balcony slabs & turquoise enclosed bays
  const bayStep = (lenZ - 1.2) / baysZ;
  for (let fl = 0; fl < floors; fl++) {
    const fy = towerStartY + fl * floorH + floorH * 0.5;
    for (let b = 0; b < baysZ; b++) {
      const bz = -lenZ * 0.5 + 0.6 + (b + 0.5) * bayStep;
      const inMidWing = Math.abs(bz - lenZ * 0.08) < midWingW * 0.48;
      const faceX = inMidWing ? frontX - 0.6 : frontX;

      // Iconic turquoise enclosed metal/glass balcony bay (left building in aerial photo)
      if (hasTealLoggia && b === baysZ - 1 && (fl === 1 || fl === 2)) {
        const loggiaBox = new THREE.Mesh(
          new THREE.BoxGeometry(0.72, floorH * 0.88, bayStep * 0.86),
          corniceTealLoggiaMat
        );
        loggiaBox.position.set(faceX - 0.28, fy, bz);
        const loggiaWin = new THREE.Mesh(
          new THREE.BoxGeometry(0.1, floorH * 0.42, bayStep * 0.52),
          mats.darkGlass
        );
        loggiaWin.position.set(faceX - 0.63, fy + 0.2, bz);
        g.add(loggiaBox, loggiaWin);
        continue;
      }

      // Top floor enclosed white aluminum sunroom veranda (Delizia photo top-right)
      if (hasSunroomTop && fl === floors - 1 && b >= baysZ - 2) {
        const sunFrame = new THREE.Mesh(
          new THREE.BoxGeometry(0.45, floorH * 0.84, bayStep * 0.86),
          corniceWhiteTerraceMat
        );
        sunFrame.position.set(faceX - 0.16, fy, bz);
        const sunGlass = new THREE.Mesh(
          new THREE.BoxGeometry(0.12, floorH * 0.64, bayStep * 0.72),
          mats.darkGlass
        );
        sunGlass.position.set(faceX - 0.36, fy + 0.05, bz);
        g.add(sunFrame, sunGlass);
        continue;
      }

      const isBalconyBay = (b + fl) % 2 === 0;
      if (isBalconyBay) {
        // Dark recessed loggia alcove + lower balcony slab + slim rail
        const recess = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, floorH * 0.72, bayStep * 0.76),
          corniceRecessShadowMat
        );
        recess.position.set(faceX - 0.04, fy - 0.05, bz);

        const winDoor = new THREE.Mesh(
          new THREE.BoxGeometry(0.12, floorH * 0.56, bayStep * 0.44),
          mats.darkGlass
        );
        winDoor.position.set(faceX - 0.15, fy - 0.05, bz);

        const slab = new THREE.Mesh(
          new THREE.BoxGeometry(0.54, 0.14, bayStep * 0.86),
          wallMat
        );
        slab.position.set(faceX - 0.24, fy - floorH * 0.42, bz);

        const railing = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, 0.65, bayStep * 0.82),
          corniceWhiteTerraceMat
        );
        railing.position.set(faceX - 0.46, fy - floorH * 0.16, bz);
        g.add(recess, winDoor, slab, railing);
      } else {
        // Standard Algerian apartment window with crisp white roller shutter box
        const shutterFrame = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 1.32, bayStep * 0.58),
          corniceWhiteTerraceMat
        );
        shutterFrame.position.set(faceX - 0.05, fy + 0.05, bz);
        const darkSlit = new THREE.Mesh(
          new THREE.BoxGeometry(0.16, 0.68, bayStep * 0.44),
          mats.darkGlass
        );
        darkSlit.position.set(faceX - 0.06, fy - 0.14, bz);
        g.add(shutterFrame, darkSlit);
      }
    }
  }

  // 4. Roofline parapet & elevator penthouse box (cage d'ascenseur)
  const roofY = towerStartY + aptH;
  const roofParapet = new THREE.Mesh(
    new THREE.BoxGeometry(depthX + 0.24, 0.42, lenZ + 0.24),
    wallMat
  );
  roofParapet.position.set(centerX, roofY + 0.2, 0);
  const penthouse = new THREE.Mesh(
    new THREE.BoxGeometry(depthX * 0.48, 1.45, lenZ * 0.24),
    wallMat
  );
  penthouse.position.set(centerX - 0.4, roofY + 0.9, lenZ * 0.1);
  g.add(roofParapet, penthouse);
}

/**
 * Recreates the iconic Delizia Pizza Corniche Building & Neighboring "PANAMA" Café:
 * - Centered Z-span = 20.4m (-10.2 .. +10.2), facing -X toward the road & sea promenade
 * - Local building front wall sits at x = -4.2; place at x = +13.5 so front sits flush at +9.3m
 */
export function createDeliziaPizzaBuilding(): THREE.Group {
  ensureDeliziaAndCornicheAssets();
  if (deliziaProto) return deliziaProto.clone(true);

  const g = new THREE.Group();
  const lenZ = 20.4;
  const depthX = 8.4;
  const frontX = -4.2;
  const podiumH = 4.95;

  // 1. Dark Espresso/Charcoal Commercial Podium Mass
  const podium = new THREE.Mesh(
    new THREE.BoxGeometry(depthX, podiumH + 0.35, lenZ),
    corniceDarkPodiumMat
  );
  podium.position.set(0, podiumH * 0.5 - 0.17, 0);
  podium.castShadow = true;
  podium.receiveShadow = true;
  g.add(podium);

  // 2. Continuous Dark Charcoal Slate Pitched Overhanging Roof Canopy (Auvent)
  const roofPivot = new THREE.Group();
  roofPivot.position.set(frontX - 0.42, 4.72, 0);
  roofPivot.rotation.z = 0.42; // Slopes cleanly downward toward -X sidewalk
  const auventRoof = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 0.14, lenZ + 0.35),
    slateRoofMat!
  );
  auventRoof.castShadow = true;
  roofPivot.add(auventRoof);
  g.add(roofPivot);

  // Under-eave dark trim & warm LED soffit downlight spots
  const soffitTrim = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.2, lenZ + 0.32),
    corniceBronzeMat
  );
  soffitTrim.position.set(frontX - 1.15, 4.35, 0);
  g.add(soffitTrim);

  // 3. Upper Mezzanine Dining Gallery Windows (2nd Floor Verrière under roof)
  const galleryZSlots = [-8.2, -6.2, -1.6, 0.4, 2.8, 5.2, 7.6];
  galleryZSlots.forEach((gz) => {
    const winPane = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 1.32, 1.75),
      corniceGalleryGlassMat
    );
    winPane.position.set(frontX - 0.05, 3.65, gz);
    const mullion = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 1.4, 0.1),
      corniceDarkPodiumMat
    );
    mullion.position.set(frontX - 0.06, 3.65, gz - 0.9);
    g.add(winPane, mullion);
  });

  // --- 4. DELIZIA PIZZA SIGNATURE ENTRANCE BAY (centered around z = -3.9) ---
  const deliziaZ = -3.9;
  const bayW = 4.25;

  // Horizontal Walnut Wood-Plank Cladding Portal projecting forward
  const woodPortal = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 4.45, bayW),
    walnutPlankMat!
  );
  woodPortal.position.set(frontX - 0.16, 2.22, deliziaZ);
  woodPortal.castShadow = true;
  g.add(woodPortal);

  // Wood canopy mini-lintel soffit glow under roof above Delizia
  for (let s = -1; s <= 1; s++) {
    const spot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.04, 8),
      corniceWarmGlowMat
    );
    spot.position.set(frontX - 0.36, 4.34, deliziaZ + s * 1.1);
    g.add(spot);
  }

  // Recessed Dark Aluminum Doorway + Warm-Lit Interior Wooden Stairs
  const doorFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 3.05, 1.66),
    corniceDarkPodiumMat
  );
  doorFrame.position.set(frontX - 0.24, 1.52, deliziaZ);
  g.add(doorFrame);

  const stairsPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.36, 2.85),
    interiorStairMat!
  );
  stairsPlane.rotation.y = -Math.PI / 2;
  stairsPlane.position.set(frontX - 0.37, 1.5, deliziaZ);
  g.add(stairsPlane);

  // Twin Chrome Door Pull Handles inside portal
  [-0.56, 0.56].forEach((hz) => {
    const bar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 1.05, 6),
      corniceChromeMat
    );
    bar.position.set(frontX - 0.4, 1.25, deliziaZ + hz);
    g.add(bar);
  });

  // Flanking Warm Brass Wall Sconces casting amber light beside the door
  [-1.35, 1.35].forEach((sz) => {
    const sconceHousing = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.26, 0.14),
      corniceDarkPodiumMat
    );
    sconceHousing.position.set(frontX - 0.36, 1.68, deliziaZ + sz);
    const sconceGlowTop = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, 0.34, 8),
      corniceWarmGlowMat
    );
    sconceGlowTop.rotation.x = Math.PI;
    sconceGlowTop.position.set(frontX - 0.35, 1.88, deliziaZ + sz);
    const sconceGlowBot = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, 0.34, 8),
      corniceWarmGlowMat
    );
    sconceGlowBot.position.set(frontX - 0.35, 1.48, deliziaZ + sz);
    g.add(sconceHousing, sconceGlowTop, sconceGlowBot);
  });

  // MAIN ROUND "DELIZIA PIZZA • AU FEU DE BOIS" PORTAL PLAQUE (overlapping top of doorway)
  const portalDrum = new THREE.Mesh(
    new THREE.CylinderGeometry(0.92, 0.92, 0.16, 28),
    corniceBronzeMat
  );
  portalDrum.rotation.z = Math.PI / 2;
  portalDrum.position.set(frontX - 0.38, 3.22, deliziaZ);
  g.add(portalDrum);

  const portalLogoDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.89, 28),
    deliziaLogoMat!
  );
  portalLogoDisc.rotation.y = -Math.PI / 2;
  portalLogoDisc.position.set(frontX - 0.47, 3.22, deliziaZ);
  g.add(portalLogoDisc);

  // PROJECTING DOUBLE-SIDED ROUND STREET SIGN ON STEEL L-BRACKET (exact detail from close-up photo!)
  const bracketH = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 1.35, 8),
    corniceDarkPodiumMat
  );
  bracketH.rotation.z = Math.PI / 2;
  bracketH.position.set(frontX - 0.95, 4.02, deliziaZ + 2.02);
  const bracketV = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.035, 0.35, 8),
    corniceDarkPodiumMat
  );
  bracketV.position.set(frontX - 1.52, 3.85, deliziaZ + 2.02);
  g.add(bracketH, bracketV);

  const streetDrum = new THREE.Mesh(
    new THREE.CylinderGeometry(0.58, 0.58, 0.14, 28),
    corniceBronzeMat
  );
  streetDrum.rotation.x = Math.PI / 2;
  streetDrum.position.set(frontX - 1.52, 3.38, deliziaZ + 2.02);
  g.add(streetDrum);

  const streetFaceFront = new THREE.Mesh(
    new THREE.CircleGeometry(0.56, 28),
    deliziaLogoMat!
  );
  streetFaceFront.position.set(frontX - 1.52, 3.38, deliziaZ + 2.1);
  const streetFaceBack = new THREE.Mesh(
    new THREE.CircleGeometry(0.56, 28),
    deliziaLogoMat!
  );
  streetFaceBack.rotation.y = Math.PI;
  streetFaceBack.position.set(frontX - 1.52, 3.38, deliziaZ + 1.94);
  g.add(streetFaceFront, streetFaceBack);

  // ROYAL BLUE CARPET RUNNER + 4 CHROME STANCHIONS & VELVET ROPES ON SIDEWALK
  const blueCarpet = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 0.06, 2.05),
    corniceBlueCarpetMat
  );
  blueCarpet.position.set(frontX - 1.18, 0.18, deliziaZ);
  blueCarpet.receiveShadow = true;
  g.add(blueCarpet);

  [-0.95, 0.95].forEach((rz) => {
    [-0.58, -1.75].forEach((rx) => {
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.15, 0.05, 10),
        corniceChromeMat
      );
      base.position.set(frontX + rx, 0.19, deliziaZ + rz);
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.03, 0.88, 8),
        corniceChromeMat
      );
      post.position.set(frontX + rx, 0.64, deliziaZ + rz);
      const knob = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 8, 8),
        corniceChromeMat
      );
      knob.position.set(frontX + rx, 1.1, deliziaZ + rz);
      g.add(base, post, knob);
    });

    // Draped royal blue velvet rope connecting front & rear stanchions
    const rope = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 1.16, 6),
      corniceBlueCarpetMat
    );
    rope.rotation.z = Math.PI / 2;
    rope.position.set(frontX - 1.16, 0.86, deliziaZ + rz);
    g.add(rope);
  });

  // Flanking Dark Steel Roll-Down Garage Shutters on Left (-8.0) & Right (-0.2) of Delizia
  [-8.0, -0.25].forEach((sz) => {
    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 2.38, 2.75),
      walnutPlankMat!
    );
    trim.position.set(frontX - 0.05, 1.18, sz);
    const shutter = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 2.12, 2.42),
      steelShutterMat!
    );
    shutter.position.set(frontX - 0.08, 1.08, sz);
    const hood = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.28, 2.95),
      slateRoofMat!
    );
    hood.rotation.z = 0.35;
    hood.position.set(frontX - 0.28, 2.48, sz);
    g.add(trim, shutter, hood);
  });

  // --- 5. NEIGHBORING "PANAMA" YELLOW CAFÉ / GLACIER (z = +1.8 .. +9.8) ---
  const panamaZ = 5.6;
  const panamaFascia = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.92, 4.15),
    corniceYellowCafeMat
  );
  panamaFascia.position.set(frontX - 0.08, 2.65, panamaZ - 1.35);
  const panamaBoard = new THREE.Mesh(
    new THREE.PlaneGeometry(3.95, 0.84),
    panamaSignMat!
  );
  panamaBoard.rotation.y = -Math.PI / 2;
  panamaBoard.position.set(frontX - 0.18, 2.65, panamaZ - 1.35);
  g.add(panamaFascia, panamaBoard);

  // Yellow & warm counter bay + dark steel shutter next to Panama
  const panamaAwning = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 0.14, 7.6),
    corniceYellowCafeMat
  );
  panamaAwning.rotation.z = 0.32;
  panamaAwning.position.set(frontX - 0.52, 2.15, panamaZ);
  const panamaShutter = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 1.98, 2.6),
    steelShutterMat!
  );
  panamaShutter.position.set(frontX - 0.08, 1.02, panamaZ + 2.2);
  const panamaGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 1.98, 3.8),
    corniceGalleryGlassMat
  );
  panamaGlass.position.set(frontX - 0.06, 1.02, panamaZ - 1.45);
  g.add(panamaAwning, panamaShutter, panamaGlass);

  // Burgundy-Red Outdoor Café Parasols + Bistro Tables on Panama sidewalk
  [3.4, 6.1, 8.6].forEach((uz) => {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 2.35, 6),
      corniceDarkPodiumMat
    );
    pole.position.set(frontX - 1.25, 1.34, uz);
    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(1.12, 0.56, 8),
      corniceRedParasolMat
    );
    canopy.position.set(frontX - 1.25, 2.52, uz);
    canopy.castShadow = true;
    const tableTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 0.05, 8),
      corniceWhiteTerraceMat
    );
    tableTop.position.set(frontX - 1.25, 0.88, uz);
    g.add(pole, canopy, tableTop);
  });

  // 6. Upper 6-Story Authentic Sandy-Beige Salamandre Apartment Tower
  addSalamandreApartmentBlock(g, {
    frontX: frontX + 0.15,
    depthX: depthX - 0.15,
    lenZ: lenZ - 0.25,
    baseY: podiumH,
    floors: 6,
    wallMat: corniceSandyMat,
    hasTealLoggia: false,
    hasSunroomTop: true,
    baysZ: 5,
  });

  deliziaProto = bakeAndMergeGroup(g);
  return deliziaProto.clone(true);
}

/**
 * Builds restyled Salamandre Corniche seafront buildings matching the reference photos:
 * - Double-level dark commercial podium with dark slate overhanging pitched canopy & upper glass gallery
 * - Vibrant neighborhood cafe fronts (magenta Cafe, teal glass brasserie, amber glacier)
 * - 5-to-6 story sandy-ochre/cream Algerian apartment block with balconies, shutters & teal loggia variant
 */
export function createSalamandreCornicheApartment(
  variant: 0 | 1 | 2,
  lenZ = 12.6
): THREE.Group {
  ensureDeliziaAndCornicheAssets();
  const key = `${variant}_${lenZ.toFixed(1)}`;
  const cached = cornicheAptProtos.get(key);
  if (cached) return cached.clone(true);

  const g = new THREE.Group();
  const depthX = 8.2;
  const frontX = -4.1;
  const podiumH = 4.85;

  // 1. Dark Commercial Podium & Overhanging Dark Tile Canopy Roof
  const podium = new THREE.Mesh(
    new THREE.BoxGeometry(depthX, podiumH + 0.35, lenZ),
    corniceDarkPodiumMat
  );
  podium.position.set(0, podiumH * 0.5 - 0.17, 0);
  podium.castShadow = true;
  podium.receiveShadow = true;
  g.add(podium);

  const roofPivot = new THREE.Group();
  roofPivot.position.set(frontX - 0.36, 4.62, 0);
  roofPivot.rotation.z = 0.4;
  const canopy = new THREE.Mesh(
    new THREE.BoxGeometry(1.55, 0.14, lenZ + 0.25),
    slateRoofMat!
  );
  canopy.castShadow = true;
  roofPivot.add(canopy);
  g.add(roofPivot);

  // Upper mezzanine glass gallery
  const upperGallery = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 1.25, lenZ - 1.0),
    corniceGalleryGlassMat
  );
  upperGallery.position.set(frontX - 0.05, 3.62, 0);
  g.add(upperGallery);

  // 2. Ground Shopfront Variant Details (matching image_4d5d1019.png panorama)
  const accentMat =
    variant === 0
      ? cornicePinkCafeMat
      : variant === 1
      ? corniceWhiteTerraceMat
      : corniceAmberCafeMat;

  const fascia = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.65, lenZ - 0.6),
    accentMat
  );
  fascia.position.set(frontX - 0.1, 2.55, 0);
  g.add(fascia);

  const signBoard = new THREE.Mesh(
    new THREE.PlaneGeometry(Math.min(lenZ - 1.8, 5.2), 0.72),
    cafeSignMaterials[variant]
  );
  signBoard.rotation.y = -Math.PI / 2;
  signBoard.position.set(frontX - 0.22, 2.56, 0);
  g.add(signBoard);

  // Alternating dark steel shutters & warm café glass bays on ground floor
  const shopBays = 3;
  const shopStep = (lenZ - 1.0) / shopBays;
  for (let b = 0; b < shopBays; b++) {
    const bz = -lenZ * 0.5 + 0.5 + (b + 0.5) * shopStep;
    const isShutter = (b + variant) % 2 === 1;
    const shopMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 2.02, shopStep * 0.8),
      isShutter ? steelShutterMat! : corniceGalleryGlassMat
    );
    shopMesh.position.set(frontX - 0.08, 1.04, bz);
    g.add(shopMesh);

    const colPillar = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 2.25, 0.32),
      variant === 0 ? cornicePinkCafeMat : variant === 2 ? walnutPlankMat! : corniceDarkPodiumMat
    );
    colPillar.position.set(frontX - 0.08, 1.12, bz - shopStep * 0.45);
    g.add(colPillar);
  }

  // Optional outdoor patio awning / parasol on Variant 0 & Variant 2
  if (variant !== 1) {
    const parasolCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.95, 0.46, 8),
      variant === 0 ? cornicePinkCafeMat : corniceRedParasolMat
    );
    parasolCone.position.set(frontX - 1.1, 2.38, lenZ * 0.22);
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 2.2, 6),
      corniceDarkPodiumMat
    );
    pole.position.set(frontX - 1.1, 1.24, lenZ * 0.22);
    g.add(parasolCone, pole);
  }

  // 3. Upper 5-or-6 Story Algerian Residence Tower
  const wallMats = [corniceSandyMat, corniceOchreMat, corniceCreamMat];
  addSalamandreApartmentBlock(g, {
    frontX: frontX + 0.15,
    depthX: depthX - 0.15,
    lenZ: lenZ - 0.2,
    baseY: podiumH,
    floors: variant === 1 ? 5 : 6,
    wallMat: wallMats[variant],
    hasTealLoggia: variant === 1,
    hasSunroomTop: variant !== 1,
    baysZ: lenZ > 11.5 ? 4 : 3,
  });

  const baked = bakeAndMergeGroup(g);
  cornicheAptProtos.set(key, baked);
  return baked.clone(true);
}

/**
 * Returns a dark paved urban backing apron behind +X buildings so alley gaps
 * between Salamandre blocks show realistic dark street/courtyard paving.
 */
export function getCornicheAlleyGroundMesh(): THREE.Mesh {
  if (!alleyGroundGeo) {
    alleyGroundGeo = new THREE.BoxGeometry(24, 0.36, 11.4);
  }
  const m = new THREE.Mesh(alleyGroundGeo, corniceAlleyPavingMat);
  m.position.set(20.6, -0.02, 0);
  m.receiveShadow = true;
  return m;
}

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

/**
 * Iconic Mostaganem "Rond-Point du Bateau" (Salamandre Sailing Ship Fountain Monument):
 * - Red & white curbed roundabout island (r = 1.92m, keeping Left/Right lanes open)
 * - Golden-terracotta brick outer apron + low masonry stone wall + green lawn ring & garden bollards
 * - Blue mosaic fountain basin + water spray jets
 * - Detailed wooden corsair ship sculpture with curved planked hull, bowsprit, mainmast, crow's nest,
 *   yardarms with furled sails, rope ladder shrouds & Algerian masthead flag.
 */
export function createSalamandreRondPoint(): THREE.Group {
  ensureBoatRondPointAssets();
  if (boatRondPointProto) {
    return boatRondPointProto.clone(true);
  }

  const g = new THREE.Group();

  // 1. Alternating red & white curbed roundabout outer ring (r = 1.84 .. 1.92m)
  const curbBlocks = 16;
  const stepA = (Math.PI * 2) / curbBlocks;
  const curbR = 1.88;
  const blockLen = 2 * curbR * Math.sin(stepA * 0.48);
  for (let i = 0; i < curbBlocks; i++) {
    const a = (i + 0.5) * stepA;
    const block = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.22, blockLen),
      i % 2 === 0 ? rpCurbRedMat : rpCurbWhiteMat
    );
    block.position.set(Math.cos(a) * curbR, 0.05, Math.sin(a) * curbR);
    block.rotation.y = -a;
    block.castShadow = true;
    block.receiveShadow = true;
    g.add(block);
  }

  // 2. Golden-ochre paved apron + stone retaining wall + green lawn ring + garden bollards
  const terracottaApron = new THREE.Mesh(
    new THREE.CylinderGeometry(1.83, 1.86, 0.14, 32),
    rpTerracottaMat
  );
  terracottaApron.position.y = 0.07;
  terracottaApron.receiveShadow = true;
  g.add(terracottaApron);

  const stoneRetainingWall = new THREE.Mesh(
    new THREE.CylinderGeometry(1.62, 1.66, 0.26, 32),
    rpStoneWallMat
  );
  stoneRetainingWall.position.y = 0.14;
  stoneRetainingWall.castShadow = true;
  stoneRetainingWall.receiveShadow = true;
  g.add(stoneRetainingWall);

  const grassLawn = new THREE.Mesh(
    new THREE.CylinderGeometry(1.56, 1.56, 0.08, 32),
    rpGrassMat
  );
  grassLawn.position.y = 0.25;
  grassLawn.receiveShadow = true;
  g.add(grassLawn);

  // Small white garden bollards encircling the stone retaining wall
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.055, 0.22, 8),
      rpCurbWhiteMat
    );
    post.position.set(Math.cos(a) * 1.59, 0.34, Math.sin(a) * 1.59);
    g.add(post);
  }

  // 3. Blue mosaic ceramic fountain basin + sparkling water & jets
  const mosaicOuterRim = new THREE.Mesh(
    new THREE.CylinderGeometry(1.36, 1.4, 0.34, 32),
    mosaicRimMat!
  );
  mosaicOuterRim.position.y = 0.36;
  mosaicOuterRim.castShadow = true;
  mosaicOuterRim.receiveShadow = true;
  g.add(mosaicOuterRim);

  const mosaicCap = new THREE.Mesh(
    new THREE.TorusGeometry(1.32, 0.065, 8, 32),
    mosaicRimMat!
  );
  mosaicCap.rotation.x = Math.PI / 2;
  mosaicCap.position.y = 0.52;
  g.add(mosaicCap);

  const basinWater = new THREE.Mesh(
    new THREE.CylinderGeometry(1.27, 1.27, 0.06, 28),
    rpWaterMat
  );
  basinWater.position.y = 0.48;
  g.add(basinWater);

  // Subtle upward fountain jets framing the ship's keel
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.06, 0.45, 5), rpSprayMat);
    jet.position.set(Math.cos(a) * 0.96, 0.66, Math.sin(a) * 0.96);
    jet.rotation.z = Math.cos(a) * 0.32;
    jet.rotation.x = -Math.sin(a) * 0.32;
    g.add(jet);
  }

  // 4. Sculpted Wooden Corsair Sailing Ship ("Le Bateau")
  const ship = new THREE.Group();
  ship.position.set(0, 0.44, 0);
  // Three-quarter angle showing classic broadside hull + rising bowsprit like reference photo
  ship.rotation.y = -0.36;

  // Curved ship hull planform extruded vertically (bow at +Z, stern at -Z)
  const hullShape = new THREE.Shape();
  hullShape.moveTo(0, 1.18); // Sharp bow stem
  hullShape.bezierCurveTo(0.28, 0.88, 0.44, 0.38, 0.43, -0.18);
  hullShape.bezierCurveTo(0.41, -0.68, 0.34, -0.96, 0.25, -1.06);
  hullShape.lineTo(-0.25, -1.06); // Stern transom
  hullShape.bezierCurveTo(-0.34, -0.96, -0.41, -0.68, -0.43, -0.18);
  hullShape.bezierCurveTo(-0.44, 0.38, -0.28, 0.88, 0, 1.18);

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 0.56,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  hullGeo.rotateX(Math.PI / 2);
  hullGeo.translate(0, 0.66, 0);
  const mainHull = new THREE.Mesh(hullGeo, shipWoodMat!);
  mainHull.castShadow = true;
  mainHull.receiveShadow = true;
  ship.add(mainHull);

  // Dark lower keel belt & wooden deck planking
  const lowerKeel = new THREE.Mesh(
    new THREE.BoxGeometry(0.44, 0.22, 1.85),
    rpDarkWoodMat
  );
  lowerKeel.position.set(0, 0.14, 0.02);
  ship.add(lowerKeel);

  // Raised stern quarterdeck ("poop deck") & forward bow forecastle
  const sternDeck = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.28, 0.64), shipWoodMat!);
  sternDeck.position.set(0, 0.8, -0.74);
  sternDeck.castShadow = true;
  const bowDeck = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.2, 0.54), shipWoodMat!);
  bowDeck.position.set(0, 0.76, 0.68);
  ship.add(sternDeck, bowDeck);

  // Gunwale rails & dark horizontal rub-strake molding on hull sides
  [-0.43, 0.43].forEach((sx) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 1.48), rpDarkWoodMat);
    rail.position.set(sx, 0.73, -0.1);
    const midStripe = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 1.45), rpDarkWoodMat);
    midStripe.position.set(sx, 0.48, -0.1);
    ship.add(rail, midStripe);
  });

  // Diagonal bowsprit spar jutting proudly from the bow (+Z/+Y)
  const bowsprit = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.044, 1.15, 7),
    rpDarkWoodMat
  );
  bowsprit.position.set(0, 1.12, 1.38);
  bowsprit.rotation.x = 0.96;
  bowsprit.castShadow = true;
  ship.add(bowsprit);

  // Furled cloth under bowsprit & tall wooden bow figurehead accent
  const bowFurled = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.032, 0.56, 6),
    rpFurledSailMat
  );
  bowFurled.position.set(0, 1.04, 1.24);
  bowFurled.rotation.x = 0.96;
  ship.add(bowFurled);

  // Tall Mainmast & Aft Spanker Gaff
  const mainMast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.058, 2.75, 8),
    rpDarkWoodMat
  );
  mainMast.position.set(0, 2.04, 0.04);
  mainMast.castShadow = true;
  ship.add(mainMast);

  const foreMast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024, 0.04, 1.85, 7),
    rpDarkWoodMat
  );
  foreMast.position.set(0, 1.62, 0.54);
  foreMast.castShadow = true;
  ship.add(foreMast);

  // Crow's nest fighting top on the mainmast
  const crowsNest = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.12, 0.18, 10),
    rpDarkWoodMat
  );
  crowsNest.position.set(0, 2.66, 0.04);
  ship.add(crowsNest);

  // Horizontal Yardarms + Furled Cream Canvas Sails draped underneath (just like photo)
  const yards: [number, number, number][] = [
    [1.12, 1.98, 0.04], // Lower main yard
    [0.86, 2.86, 0.04], // Upper topsail yard
    [0.72, 1.72, 0.54], // Foremast yard
    [0.54, 2.32, 0.54], // Fore topsail yard
  ];
  yards.forEach(([yw, yy, yz]) => {
    const spar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, yw, 6), rpDarkWoodMat);
    spar.rotation.z = Math.PI / 2;
    spar.position.set(0, yy, yz);
    spar.castShadow = true;

    const sailRoll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.048, yw * 0.88, 6),
      rpFurledSailMat
    );
    sailRoll.rotation.z = Math.PI / 2;
    sailRoll.position.set(0, yy - 0.06, yz + 0.03);
    ship.add(spar, sailRoll);
  });

  // Aft diagonal gaff boom angling back over the stern
  const gaff = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.032, 1.15, 6), rpDarkWoodMat);
  gaff.position.set(0, 1.54, -0.46);
  gaff.rotation.x = -0.68;
  ship.add(gaff);

  // Port & Starboard Rope Shroud Rigging Ladders (iconic V-silhouettes on both sides of mast)
  const addWire = (p1: THREE.Vector3, p2: THREE.Vector3, rad = 0.011) => {
    const dir = new THREE.Vector3().subVectors(p2, p1);
    const len = dir.length();
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, len, 4), rpRiggingMat);
    rope.position.copy(p1).addScaledVector(dir, 0.5);
    rope.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    ship.add(rope);
  };

  for (const side of [-1, 1]) {
    const topAttach = new THREE.Vector3(side * 0.08, 2.66, 0.04);
    const botFront = new THREE.Vector3(side * 0.42, 0.74, 0.24);
    const botMid = new THREE.Vector3(side * 0.42, 0.74, 0.04);
    const botBack = new THREE.Vector3(side * 0.41, 0.74, -0.18);
    addWire(topAttach, botFront, 0.012);
    addWire(topAttach, botMid, 0.012);
    addWire(topAttach, botBack, 0.012);

    // Horizontal ratline ladder rungs across the shrouds
    for (let r = 1; r <= 5; r++) {
      const rt = r / 6;
      const pA = new THREE.Vector3().lerpVectors(botFront, topAttach, rt);
      const pB = new THREE.Vector3().lerpVectors(botBack, topAttach, rt);
      addWire(pA, pB, 0.008);
    }
  }

  // Forestays & backstays connecting masthead, foremast, bowsprit & stern
  addWire(new THREE.Vector3(0, 3.35, 0.04), new THREE.Vector3(0, 1.48, 1.84), 0.012);
  addWire(new THREE.Vector3(0, 2.52, 0.54), new THREE.Vector3(0, 1.32, 1.62), 0.011);
  addWire(new THREE.Vector3(0, 3.35, 0.04), new THREE.Vector3(0, 0.94, -1.04), 0.012);

  // Small Algerian flag fluttering atop the mainmast
  const mastFlag = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.28), mastFlagMat!);
  mastFlag.position.set(0, 3.36, -0.18);
  mastFlag.rotation.y = Math.PI / 2;
  ship.add(mastFlag);

  g.add(ship);

  boatRondPointProto = bakeAndMergeGroup(g);
  return boatRondPointProto.clone(true);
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
  disposeGroup(boatRondPointProto);
  boatRondPointProto = null;
  disposeGroup(deliziaProto);
  deliziaProto = null;
  cornicheAptProtos.forEach((proto) => disposeGroup(proto));
  cornicheAptProtos.clear();
  if (alleyGroundGeo) {
    alleyGroundGeo.dispose();
    alleyGroundGeo = null;
  }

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
  if (mosaicRimMat) {
    mosaicRimMat.dispose();
    mosaicRimMat = null;
  }
  if (mosaicPoolTex) {
    mosaicPoolTex.dispose();
    mosaicPoolTex = null;
  }
  if (shipWoodMat) {
    shipWoodMat.dispose();
    shipWoodMat = null;
  }
  if (shipWoodTex) {
    shipWoodTex.dispose();
    shipWoodTex = null;
  }
  if (mastFlagMat) {
    mastFlagMat.dispose();
    mastFlagMat = null;
  }
  if (deliziaLogoMat) {
    deliziaLogoMat.dispose();
    deliziaLogoMat = null;
  }
  if (deliziaLogoTex) {
    deliziaLogoTex.dispose();
    deliziaLogoTex = null;
  }
  if (walnutPlankMat) {
    walnutPlankMat.dispose();
    walnutPlankMat = null;
  }
  if (walnutPlankTex) {
    walnutPlankTex.dispose();
    walnutPlankTex = null;
  }
  if (slateRoofMat) {
    slateRoofMat.dispose();
    slateRoofMat = null;
  }
  if (slateRoofTex) {
    slateRoofTex.dispose();
    slateRoofTex = null;
  }
  if (steelShutterMat) {
    steelShutterMat.dispose();
    steelShutterMat = null;
  }
  if (steelShutterTex) {
    steelShutterTex.dispose();
    steelShutterTex = null;
  }
  if (interiorStairMat) {
    interiorStairMat.dispose();
    interiorStairMat = null;
  }
  if (interiorStairTex) {
    interiorStairTex.dispose();
    interiorStairTex = null;
  }
  if (panamaSignMat) {
    panamaSignMat.dispose();
    panamaSignMat = null;
  }
  if (panamaSignTex) {
    panamaSignTex.dispose();
    panamaSignTex = null;
  }
  cafeSignMaterials.forEach((m) => m.dispose());
  cafeSignMaterials.length = 0;
  cafeSignTextures.forEach((t) => t.dispose());
  cafeSignTextures.length = 0;
}
