import * as THREE from 'three';

let maxAnisotropy = 4;

export function setTextureMaxAnisotropy(val: number) {
  maxAnisotropy = Math.max(1, Math.min(val, 16));
}

export function safeRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number | number[] = 0
) {
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
    return;
  }
  let radius = 0;
  if (typeof r === 'number') {
    radius = r;
  } else if (Array.isArray(r) && r.length > 0) {
    radius = r[0];
  }
  radius = Math.min(radius, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Converts a grayscale height canvas into a tangent-space normal map DataTexture.
 */
function heightCanvasToNormalTexture(
  heightCanvas: HTMLCanvasElement,
  strength = 2.0,
  repeatX = 1,
  repeatY = 1
): THREE.DataTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const ctx = heightCanvas.getContext('2d')!;
  const src = ctx.getImageData(0, 0, w, h).data;
  const out = new Uint8Array(w * h * 4);

  const sampleH = (x: number, y: number) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (sampleH(x + 1, y) - sampleH(x - 1, y)) * strength;
      const dy = (sampleH(x, y + 1) - sampleH(x, y - 1)) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1.0;
      const invLen = 1.0 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      const idx = (y * w + x) * 4;
      out[idx] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
      out[idx + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
      out[idx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      out[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(out, w, h, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export interface PBRTextureSet {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
}

class TextureLibrary {
  private cache = new Map<string, THREE.Texture>();
  private pbrCache = new Map<string, PBRTextureSet>();

  public getRoadPBR(): PBRTextureSet {
    const key = 'road_pbr';
    if (this.pbrCache.has(key)) return this.pbrCache.get(key)!;

    const size = 512;
    const [albedoC, aCtx] = makeCanvas(size, size);
    const [heightC, hCtx] = makeCanvas(size, size);
    const [roughC, rCtx] = makeCanvas(size, size);

    // Base weathered dark asphalt
    aCtx.fillStyle = '#252a32';
    aCtx.fillRect(0, 0, size, size);
    hCtx.fillStyle = '#808080';
    hCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#c8c8c8'; // ~0.78 base roughness
    rCtx.fillRect(0, 0, size, size);

    // Micro aggregate gravel & worn tar grain
    for (let i = 0; i < 6500; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const s = 1 + Math.random() * 2;
      const v = 28 + Math.floor(Math.random() * 34);
      aCtx.fillStyle = `rgb(${v},${v + 3},${v + 7})`;
      aCtx.fillRect(x, y, s, s);

      const hv = 100 + Math.floor(Math.random() * 55);
      hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
      hCtx.fillRect(x, y, s, s);
    }

    // Smooth glossy tire-wear tracks & subtle Mediterranean sheen patches
    const toPx = (worldX: number) => ((worldX + 4.7) / 9.4) * size;
    const lanes = [-2.65, 0, 2.65];

    lanes.forEach((lx) => {
      const cx = toPx(lx);
      [-20, 20].forEach((tireOff) => {
        const grad = rCtx.createLinearGradient(cx + tireOff - 16, 0, cx + tireOff + 16, 0);
        grad.addColorStop(0, 'rgba(130,130,130,0)');
        grad.addColorStop(0.5, 'rgba(95,95,95,0.55)');
        grad.addColorStop(1, 'rgba(130,130,130,0)');
        rCtx.fillStyle = grad;
        rCtx.fillRect(cx + tireOff - 16, 0, 32, size);
      });
    });

    // Occasional organic tar repair cracks
    aCtx.strokeStyle = '#171a20';
    aCtx.lineWidth = 2;
    rCtx.strokeStyle = '#555555';
    rCtx.lineWidth = 3;
    for (let c = 0; c < 4; c++) {
      let cx = 60 + Math.random() * (size - 120);
      let cy = Math.random() * size;
      aCtx.beginPath();
      rCtx.beginPath();
      aCtx.moveTo(cx, cy);
      rCtx.moveTo(cx, cy);
      for (let s = 0; s < 6; s++) {
        cx += (Math.random() - 0.5) * 26;
        cy += 18;
        aCtx.lineTo(cx, cy);
        rCtx.lineTo(cx, cy);
      }
      aCtx.stroke();
      rCtx.stroke();
    }

    // Embedded steel tramways & concrete ballast bed
    lanes.forEach((lx, idx) => {
      const cx = toPx(lx);
      const halfGauge = 34;

      // Brushed concrete tramway corridor in center lane
      if (idx === 1) {
        aCtx.fillStyle = 'rgba(155, 162, 170, 0.22)';
        aCtx.fillRect(cx - 50, 0, 100, size);
        // Subtle sleeper joint seams
        aCtx.fillStyle = 'rgba(20, 24, 30, 0.25)';
        hCtx.fillStyle = '#555555';
        for (let y = 0; y < size; y += 64) {
          aCtx.fillRect(cx - 48, y, 96, 3);
          hCtx.fillRect(cx - 48, y, 96, 3);
        }
      }

      // Recessed rail groove + gleaming brushed steel rail top
      [-halfGauge, halfGauge].forEach((offset) => {
        aCtx.fillStyle = '#12161c';
        aCtx.fillRect(cx + offset - 5, 0, 10, size);
        hCtx.fillStyle = '#303030';
        hCtx.fillRect(cx + offset - 5, 0, 10, size);

        aCtx.fillStyle = '#b8c4d0';
        aCtx.fillRect(cx + offset - 2, 0, 4, size);
        hCtx.fillStyle = '#f0f0f0';
        hCtx.fillRect(cx + offset - 2, 0, 4, size);
        rCtx.fillStyle = '#282828'; // Shiny steel rails!
        rCtx.fillRect(cx + offset - 2, 0, 4, size);
      });
    });

    // Weathered crisp road markings
    [-1.325, 1.325].forEach((dx) => {
      const x = toPx(dx);
      aCtx.fillStyle = 'rgba(240, 242, 245, 0.8)';
      rCtx.fillStyle = '#909090';
      for (let y = 16; y < size; y += 96) {
        aCtx.fillRect(x - 3, y, 6, 48);
        rCtx.fillRect(x - 3, y, 6, 48);
      }
    });

    [-4.35, 4.35].forEach((ex) => {
      const x = toPx(ex);
      aCtx.fillStyle = 'rgba(240, 242, 245, 0.85)';
      aCtx.fillRect(x - 3, 0, 6, size);
    });

    const set: PBRTextureSet = {
      map: finalizeTexture(albedoC, true, 1, 4),
      normalMap: heightCanvasToNormalTexture(heightC, 2.6, 1, 4),
      roughnessMap: finalizeTexture(roughC, false, 1, 4),
    };
    this.pbrCache.set(key, set);
    return set;
  }

  public getSidewalkPBR(): PBRTextureSet {
    const key = 'sidewalk_pbr';
    if (this.pbrCache.has(key)) return this.pbrCache.get(key)!;

    const size = 256;
    const [albedoC, aCtx] = makeCanvas(size, size);
    const [heightC, hCtx] = makeCanvas(size, size);
    const [roughC, rCtx] = makeCanvas(size, size);

    aCtx.fillStyle = '#d4cab8';
    aCtx.fillRect(0, 0, size, size);
    hCtx.fillStyle = '#d8d8d8';
    hCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#d4d4d4';
    rCtx.fillRect(0, 0, size, size);

    // Subtle stone color variation per tile
    for (let gy = 0; gy < 4; gy++) {
      for (let gx = 0; gx < 4; gx++) {
        const shade = -8 + Math.floor(Math.random() * 16);
        aCtx.fillStyle = `rgb(${212 + shade},${202 + shade},${184 + shade})`;
        aCtx.fillRect(gx * 64 + 2, gy * 64 + 2, 60, 60);
      }
    }

    // Surface grain
    for (let i = 0; i < 1600; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      aCtx.fillStyle = i % 2 === 0 ? 'rgba(90,80,70,0.08)' : 'rgba(255,255,255,0.08)';
      aCtx.fillRect(x, y, 2, 2);
    }

    // Grout joints
    aCtx.strokeStyle = '#9e9280';
    aCtx.lineWidth = 4;
    hCtx.strokeStyle = '#404040';
    hCtx.lineWidth = 5;
    for (let p = 0; p <= size; p += 64) {
      aCtx.beginPath();
      aCtx.moveTo(p, 0);
      aCtx.lineTo(p, size);
      aCtx.stroke();
      aCtx.beginPath();
      aCtx.moveTo(0, p);
      aCtx.lineTo(size, p);
      aCtx.stroke();

      hCtx.beginPath();
      hCtx.moveTo(p, 0);
      hCtx.lineTo(p, size);
      hCtx.stroke();
      hCtx.beginPath();
      hCtx.moveTo(0, p);
      hCtx.lineTo(size, p);
      hCtx.stroke();
    }

    const set: PBRTextureSet = {
      map: finalizeTexture(albedoC, true, 2, 14),
      normalMap: heightCanvasToNormalTexture(heightC, 2.2, 2, 14),
      roughnessMap: finalizeTexture(roughC, false, 2, 14),
    };
    this.pbrCache.set(key, set);
    return set;
  }

  public getStuccoNormalMap(): THREE.Texture {
    const key = 'stucco_normal';
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [hC, hCtx] = makeCanvas(256, 256);
    hCtx.fillStyle = '#808080';
    hCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4200; i++) {
      const v = 105 + Math.floor(Math.random() * 46);
      hCtx.fillStyle = `rgb(${v},${v},${v})`;
      hCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }
    // Horizontal ashlar stone joints
    hCtx.fillStyle = '#5a5a5a';
    for (let y = 0; y < 256; y += 32) {
      hCtx.fillRect(0, y, 256, 2);
    }
    const normal = heightCanvasToNormalTexture(hC, 1.7, 2, 3);
    this.cache.set(key, normal);
    return normal;
  }

  public getCurbTexture(): THREE.Texture {
    const key = 'curb_red_white';
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [canvas, ctx] = makeCanvas(256, 64);
    ctx.fillStyle = '#e8eaed';
    ctx.fillRect(0, 0, 128, 64);
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(128, 0, 128, 64);

    // Realistic street scuffing & curb wear
    for (let i = 0; i < 450; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(30,30,30,0.1)' : 'rgba(255,255,255,0.08)';
      ctx.fillRect(Math.random() * 256, Math.random() * 64, 3, 2);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(0, 50, 256, 14);

    const tex = finalizeTexture(canvas, true, 18, 1);
    this.cache.set(key, tex);
    return tex;
  }

  public getSignTexture(text: string, bg: string, fg: string): THREE.Texture {
    const key = `sign_${text}_${bg}`;
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [canvas, ctx] = makeCanvas(512, 128);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = fg;
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 496, 112);

    ctx.fillStyle = fg;
    ctx.font = 'bold 42px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 66);

    const tex = finalizeTexture(canvas, true, 1, 1);
    this.cache.set(key, tex);
    return tex;
  }

  public getSandPBR(): PBRTextureSet {
    const key = 'sand_pbr';
    if (this.pbrCache.has(key)) return this.pbrCache.get(key)!;

    const size = 256;
    const [albedoC, aCtx] = makeCanvas(size, size);
    const [heightC, hCtx] = makeCanvas(size, size);
    const [roughC, rCtx] = makeCanvas(size, size);

    aCtx.fillStyle = '#dec096';
    aCtx.fillRect(0, 0, size, size);
    hCtx.fillStyle = '#808080';
    hCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#e5e5e5';
    rCtx.fillRect(0, 0, size, size);

    // Wind-rippled coastal sand dunes
    for (let y = 0; y < size; y++) {
      const ripple = Math.sin((y / size) * Math.PI * 16) * 14;
      const v = Math.round(128 + ripple);
      hCtx.fillStyle = `rgb(${v},${v},${v})`;
      hCtx.fillRect(0, y, size, 1);
    }
    for (let i = 0; i < 2400; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      aCtx.fillStyle = i % 2 === 0 ? 'rgba(180,145,100,0.35)' : 'rgba(248,228,196,0.3)';
      aCtx.fillRect(x, y, 2, 2);
    }

    const set: PBRTextureSet = {
      map: finalizeTexture(albedoC, true, 8, 8),
      normalMap: heightCanvasToNormalTexture(heightC, 1.8, 8, 8),
      roughnessMap: finalizeTexture(roughC, false, 8, 8),
    };
    this.pbrCache.set(key, set);
    return set;
  }

  public getClockFaceTexture(): THREE.Texture {
    const key = 'city_hall_clock';
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [canvas, ctx] = makeCanvas(128, 128);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(64, 64, 54, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(64 + Math.cos(ang) * 42, 64 + Math.sin(ang) * 42);
      ctx.lineTo(64 + Math.cos(ang) * 50, 64 + Math.sin(ang) * 50);
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(64, 64);
    ctx.lineTo(64, 30);
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(64, 64);
    ctx.lineTo(92, 64);
    ctx.stroke();

    const tex = finalizeTexture(canvas, true, 1, 1);
    this.cache.set(key, tex);
    return tex;
  }

  public getContactShadowTexture(): THREE.Texture {
    const key = 'contact_shadow_radial';
    if (this.cache.has(key)) return this.cache.get(key)!;

    const size = 128;
    const [canvas, ctx] = makeCanvas(size, size);
    const cx = size / 2;
    const grad = ctx.createRadialGradient(cx, cx, size * 0.06, cx, cx, size * 0.48);
    grad.addColorStop(0, 'rgba(6, 12, 22, 0.78)');
    grad.addColorStop(0.45, 'rgba(6, 12, 22, 0.42)');
    grad.addColorStop(0.78, 'rgba(6, 12, 22, 0.12)');
    grad.addColorStop(1, 'rgba(6, 12, 22, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    this.cache.set(key, tex);
    return tex;
  }

  public disposeAll() {
    this.cache.forEach((tex) => tex.dispose());
    this.cache.clear();
    this.pbrCache.forEach((set) => {
      set.map.dispose();
      set.normalMap.dispose();
      set.roughnessMap.dispose();
    });
    this.pbrCache.clear();
  }
}

export const textureLibrary = new TextureLibrary();
