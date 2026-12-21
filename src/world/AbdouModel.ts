import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const ABDOU_HEIGHT = 1.78;

export interface AbdouBones {
  hips: THREE.Bone;
  spine: THREE.Bone;
  chest: THREE.Bone;
  head: THREE.Bone;
  upperArmL: THREE.Bone;
  foreArmL: THREE.Bone;
  upperArmR: THREE.Bone;
  foreArmR: THREE.Bone;
  thighL: THREE.Bone;
  shinL: THREE.Bone;
  thighR: THREE.Bone;
  shinR: THREE.Bone;
}

export interface AbdouRigInstance {
  root: THREE.Group;
  skinnedMesh: THREE.SkinnedMesh;
  bones: AbdouBones;
  baseHipsY: number;
}

interface CachedAbdouAsset {
  geometry: THREE.BufferGeometry;
  material: THREE.Material | THREE.Material[];
}

let cachedAbdou: CachedAbdouAsset | null = null;
let loadPromise: Promise<boolean> | null = null;
const readyListeners = new Set<() => void>();

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

/**
 * Computes smooth 12-bone humanoid skinning weights for the normalized Abdou geometry
 * (centered X/Z, grounded min.y = 0, height = ABDOU_HEIGHT, facing -Z).
 */
function applyHumanoidSkinning(geo: THREE.BufferGeometry, scaleFactor: number) {
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const count = pos.count;
  const skinIndices = new Uint16Array(count * 4);
  const skinWeights = new Float32Array(count * 4);

  // Bone indices:
  // 0: hips, 1: spine, 2: chest, 3: head,
  // 4: upperArmL, 5: foreArmL, 6: upperArmR, 7: foreArmR,
  // 8: thighL, 9: shinL, 10: thighR, 11: shinR
  const weightsTemp = new Float32Array(12);

  for (let i = 0; i < count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = y / ABDOU_HEIGHT;
    const xRaw = x / scaleFactor;
    const absXRaw = Math.abs(xRaw);

    weightsTemp.fill(0);

    // 1. Arms (outside torso boundary between shoulder t=0.81 and fingertips t=0.41)
    const armSplitRaw = 0.178 - smoothstep(0.54, 0.76, t) * 0.036;
    const armHoriz = smoothstep(armSplitRaw - 0.022, armSplitRaw + 0.022, absXRaw);
    const armVert = smoothstep(0.4, 0.43, t) * (1 - smoothstep(0.78, 0.83, t));
    const wArm = armHoriz * armVert;

    if (wArm > 0.0001) {
      const elbowBlend = smoothstep(0.58, 0.65, t); // 1 = upperArm, 0 = foreArm
      if (x < 0) {
        weightsTemp[4] += wArm * elbowBlend;
        weightsTemp[5] += wArm * (1 - elbowBlend);
      } else {
        weightsTemp[6] += wArm * elbowBlend;
        weightsTemp[7] += wArm * (1 - elbowBlend);
      }
    }

    // 2. Head (above neck t=0.83..0.885)
    const wHead = smoothstep(0.83, 0.885, t) * (1 - wArm);
    weightsTemp[3] += wHead;

    // 3. Legs (below pelvis t=0.415..0.495, excluding arms/hands)
    const wLeg = (1 - smoothstep(0.415, 0.495, t)) * (1 - wArm);
    if (wLeg > 0.0001) {
      // Smooth left/right leg blend only near center crotch line
      const rightFactor = smoothstep(-0.025, 0.025, xRaw);
      const leftFactor = 1 - rightFactor;
      const kneeBlend = smoothstep(0.21, 0.27, t); // 1 = thigh, 0 = shin

      if (leftFactor > 0.0001) {
        weightsTemp[8] += wLeg * leftFactor * kneeBlend;
        weightsTemp[9] += wLeg * leftFactor * (1 - kneeBlend);
      }
      if (rightFactor > 0.0001) {
        weightsTemp[10] += wLeg * rightFactor * kneeBlend;
        weightsTemp[11] += wLeg * rightFactor * (1 - kneeBlend);
      }
    }

    // 4. Torso remainder -> hips / spine / chest
    const wTorso = Math.max(0, 1 - wArm - wHead - wLeg);
    if (wTorso > 0.0001) {
      const hipToSpine = smoothstep(0.49, 0.59, t);
      const spineToChest = smoothstep(0.64, 0.74, t);
      weightsTemp[0] += wTorso * (1 - hipToSpine);
      weightsTemp[1] += wTorso * hipToSpine * (1 - spineToChest);
      weightsTemp[2] += wTorso * hipToSpine * spineToChest;
    }

    // Pick top 4 bone influences and normalize to sum = 1
    const topIdx = [0, 0, 0, 0];
    const topW = [0, 0, 0, 0];

    for (let b = 0; b < 12; b++) {
      const w = weightsTemp[b];
      if (w <= topW[3]) continue;
      for (let slot = 0; slot < 4; slot++) {
        if (w > topW[slot]) {
          for (let shift = 3; shift > slot; shift--) {
            topW[shift] = topW[shift - 1];
            topIdx[shift] = topIdx[shift - 1];
          }
          topW[slot] = w;
          topIdx[slot] = b;
          break;
        }
      }
    }

    const sum = topW[0] + topW[1] + topW[2] + topW[3] || 1;
    const base = i * 4;
    for (let slot = 0; slot < 4; slot++) {
      skinIndices[base + slot] = topIdx[slot];
      skinWeights[base + slot] = topW[slot] / sum;
    }
  }

  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
}

const fallbackLogoTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1, THREE.RGBAFormat);
fallbackLogoTex.needsUpdate = true;

const logoUniforms = {
  uClubLogoMap: { value: fallbackLogoTex as THREE.Texture },
  uClubLogoReady: { value: 0 },
};

let logoLoadPromise: Promise<void> | null = null;

/**
 * Loads `/mostarunclub.png`, knocks out the white background so only the crisp blue
 * "MOSTA RUN CLUB" print remains, and auto-crops tight to the lettering bounds.
 */
function ensureClubLogoLoaded(): Promise<void> {
  if (logoLoadPromise) return logoLoadPromise;

  logoLoadPromise = new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const tmp = document.createElement('canvas');
      tmp.width = img.naturalWidth || img.width;
      tmp.height = img.naturalHeight || img.height;
      const tCtx = tmp.getContext('2d');
      if (!tCtx || tmp.width === 0 || tmp.height === 0) {
        resolve();
        return;
      }

    tCtx.drawImage(img, 0, 0);
    const imgData = tCtx.getImageData(0, 0, tmp.width, tmp.height);
    const d = imgData.data;

    let minX = tmp.width;
    let minY = tmp.height;
    let maxX = -1;
    let maxY = -1;

    for (let y = 0; y < tmp.height; y++) {
      for (let x = 0; x < tmp.width; x++) {
        const idx = (y * tmp.width + x) * 4;
        const r = d[idx];
        const g = d[idx + 1];
        const b = d[idx + 2];
        const a = d[idx + 3];
        const minC = Math.min(r, g, b);
        const maxC = Math.max(r, g, b);
        const sat = maxC - minC;

        // Smoothly knock out near-white neutral background pixels while preserving crisp edges
        const bgMask = smoothstep(205, 242, minC) * (1 - smoothstep(14, 34, sat));
        const outAlpha = Math.round(a * (1 - bgMask));
        d[idx + 3] = outAlpha;

        if (outAlpha > 24) {
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
        }
      }
    }
    tCtx.putImageData(imgData, 0, 0);

    // Copy tight cropped logo onto a clean 512x512 transparent texture
    const out = document.createElement('canvas');
    out.width = 512;
    out.height = 512;
    const oCtx = out.getContext('2d')!;
    if (maxX >= minX && maxY >= minY) {
      const cropW = maxX - minX + 1;
      const cropH = maxY - minY + 1;
      const pad = 20;
      const avail = 512 - pad * 2;
      const scale = Math.min(avail / cropW, avail / cropH);
      const dw = cropW * scale;
      const dh = cropH * scale;
      oCtx.drawImage(
        tmp,
        minX,
        minY,
        cropW,
        cropH,
        (512 - dw) * 0.5,
        (512 - dh) * 0.5,
        dw,
        dh
      );
    } else {
      oCtx.drawImage(tmp, 0, 0, 512, 512);
    }

    const tex = new THREE.CanvasTexture(out);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.anisotropy = 8;
    tex.needsUpdate = true;

    logoUniforms.uClubLogoMap.value = tex;
    logoUniforms.uClubLogoReady.value = 1;
    resolve();
  };
  img.onerror = () => resolve();
  img.src = '/mostarunclub.png';
  });

  return logoLoadPromise;
}

function applyTshirtClubPrints(mat: THREE.Material) {
  const stdMat = mat as THREE.MeshStandardMaterial;
  stdMat.customProgramCacheKey = () => 'abdou_mostarunclub_v1';
  stdMat.onBeforeCompile = (shader) => {
    shader.uniforms.uClubLogoMap = logoUniforms.uClubLogoMap;
    shader.uniforms.uClubLogoReady = logoUniforms.uClubLogoReady;

    shader.vertexShader = `
      varying vec3 vAbdouRestPos;
      varying vec3 vAbdouRestNormal;
      ${shader.vertexShader}
    `.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      vAbdouRestPos = position;
      vAbdouRestNormal = normal;
      `
    );

    shader.fragmentShader = `
      uniform sampler2D uClubLogoMap;
      uniform float uClubLogoReady;
      varying vec3 vAbdouRestPos;
      varying vec3 vAbdouRestNormal;
      ${shader.fragmentShader}
    `.replace(
      '#include <map_fragment>',
      `
      #include <map_fragment>
      vec3 nRest = normalize(vAbdouRestNormal);

      // Erase pre-existing blue/dark graphic markings on front t-shirt -> clean simple white
      if (
        vAbdouRestPos.z < -0.02 &&
        nRest.z < -0.1 &&
        abs(vAbdouRestPos.x) < 0.145 &&
        vAbdouRestPos.y > 0.98 &&
        vAbdouRestPos.y < 1.425
      ) {
        float isNotSkin = step(diffuseColor.r - 0.015, diffuseColor.b);
        float isBlueInk = smoothstep(0.008, 0.045, diffuseColor.b - diffuseColor.r);
        float isDarkPrint = (1.0 - smoothstep(0.42, 0.65, min(diffuseColor.r, diffuseColor.g))) * isNotSkin;
        float cleanMask = clamp(max(isBlueInk, isDarkPrint), 0.0, 1.0);
        // Smooth edge feather around torso boundary so transition to clean white is invisible
        float horizFeather = 1.0 - smoothstep(0.12, 0.145, abs(vAbdouRestPos.x));
        float topFeather = 1.0 - smoothstep(1.39, 1.425, vAbdouRestPos.y);
        float botFeather = smoothstep(0.98, 1.03, vAbdouRestPos.y);
        cleanMask *= horizFeather * topFeather * botFeather;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.77, 0.78, 0.79), cleanMask);
      }

      if (uClubLogoReady > 0.5) {
        // Large centered back print (+Z side, upper back)
        if (nRest.z > 0.35) {
          vec2 backUv = vec2(
            (vAbdouRestPos.x + 0.115) / 0.23,
            (vAbdouRestPos.y - 1.145) / 0.25
          );
          if (backUv.x >= 0.0 && backUv.x <= 1.0 && backUv.y >= 0.0 && backUv.y <= 1.0) {
            vec4 logo = texture2D(uClubLogoMap, backUv);
            float edgeFade = smoothstep(0.35, 0.55, nRest.z);
            diffuseColor.rgb = mix(diffuseColor.rgb, logo.rgb, logo.a * edgeFade);
          }
        }

        // Small front top-left chest print (-Z side, wearer's left upper chest)
        if (nRest.z < -0.35) {
          vec2 frontUv = vec2(
            (-0.02 - vAbdouRestPos.x) / 0.085,
            (vAbdouRestPos.y - 1.285) / 0.095
          );
          if (frontUv.x >= 0.0 && frontUv.x <= 1.0 && frontUv.y >= 0.0 && frontUv.y <= 1.0) {
            vec4 logo = texture2D(uClubLogoMap, frontUv);
            float edgeFade = smoothstep(-0.35, -0.55, nRest.z);
            diffuseColor.rgb = mix(diffuseColor.rgb, logo.rgb, logo.a * edgeFade);
          }
        }
      }
      `
    );
  };
  stdMat.needsUpdate = true;
}

export function onAbdouModelReady(cb: () => void): () => void {
  if (cachedAbdou) {
    cb();
    return () => {};
  }
  readyListeners.add(cb);
  return () => readyListeners.delete(cb);
}

export function preloadAbdouModel(): Promise<boolean> {
  const logoReady = ensureClubLogoLoaded();
  if (cachedAbdou) return logoReady.then(() => true);
  if (loadPromise) return loadPromise;

  const glbPromise = new Promise<CachedAbdouAsset | null>((resolve) => {
    const loader = new GLTFLoader();
    loader.load(
      '/models/opt/abdou.glb',
      (gltf) => {
        gltf.scene.updateMatrixWorld(true);

        let sourceMesh: THREE.Mesh | null = null;
        gltf.scene.traverse((obj) => {
          if (!sourceMesh && (obj as THREE.Mesh).isMesh) {
            sourceMesh = obj as THREE.Mesh;
          }
        });

        if (!sourceMesh) {
          resolve(null);
          return;
        }

        const meshObj = sourceMesh as THREE.Mesh;
        const geo = meshObj.geometry.clone();
        geo.applyMatrix4(meshObj.matrixWorld);

        // Model natively faces +Z; rotate 180 deg around Y so forward is -Z
        geo.rotateY(Math.PI);
        geo.computeBoundingBox();

        const box = geo.boundingBox!;
        const size = box.getSize(new THREE.Vector3());
        const scaleFactor = ABDOU_HEIGHT / Math.max(size.y, 0.001);
        geo.scale(scaleFactor, scaleFactor, scaleFactor);
        geo.computeBoundingBox();

        const scaledBox = geo.boundingBox!;
        const center = scaledBox.getCenter(new THREE.Vector3());
        geo.translate(-center.x, -scaledBox.min.y, -center.z);
        geo.computeBoundingBox();
        geo.computeBoundingSphere();

        applyHumanoidSkinning(geo, scaleFactor);

        // Tune materials for crisp daylight & apply Mosta Run Club t-shirt prints
        const origMat = meshObj.material;
        const mats = Array.isArray(origMat) ? origMat : [origMat];
        for (const m of mats) {
          if (m && 'envMapIntensity' in m) {
            (m as THREE.MeshStandardMaterial).envMapIntensity = 1.15;
            applyTshirtClubPrints(m);
          }
        }

        resolve({
          geometry: geo,
          material: origMat,
        });
      },
      undefined,
      () => resolve(null)
    );
  });

  loadPromise = Promise.all([glbPromise, logoReady]).then(([asset]) => {
    if (!asset) return false;
    cachedAbdou = asset;
    readyListeners.forEach((cb) => cb());
    readyListeners.clear();
    return true;
  });

  return loadPromise;
}

export function isAbdouReady(): boolean {
  return cachedAbdou !== null;
}

export function createAbdouRig(): AbdouRigInstance | null {
  if (!cachedAbdou) return null;

  const root = new THREE.Group();
  const baseHipsY = 0.48 * ABDOU_HEIGHT;

  // Build 12-bone humanoid hierarchy matching applyHumanoidSkinning()
  const hips = new THREE.Bone();
  hips.position.set(0, baseHipsY, 0);

  const spine = new THREE.Bone();
  spine.position.set(0, 0.12 * ABDOU_HEIGHT, 0);
  hips.add(spine);

  const chest = new THREE.Bone();
  chest.position.set(0, 0.15 * ABDOU_HEIGHT, 0);
  spine.add(chest);

  const head = new THREE.Bone();
  head.position.set(0, 0.11 * ABDOU_HEIGHT, 0);
  chest.add(head);

  const upperArmL = new THREE.Bone();
  upperArmL.position.set(-0.145, 0.02 * ABDOU_HEIGHT, 0);
  chest.add(upperArmL);

  const foreArmL = new THREE.Bone();
  foreArmL.position.set(-0.025, -0.15 * ABDOU_HEIGHT, 0);
  upperArmL.add(foreArmL);

  const upperArmR = new THREE.Bone();
  upperArmR.position.set(0.145, 0.02 * ABDOU_HEIGHT, 0);
  chest.add(upperArmR);

  const foreArmR = new THREE.Bone();
  foreArmR.position.set(0.025, -0.15 * ABDOU_HEIGHT, 0);
  upperArmR.add(foreArmR);

  const thighL = new THREE.Bone();
  thighL.position.set(-0.09, -0.02 * ABDOU_HEIGHT, 0);
  hips.add(thighL);

  const shinL = new THREE.Bone();
  shinL.position.set(0, -0.22 * ABDOU_HEIGHT, 0);
  thighL.add(shinL);

  const thighR = new THREE.Bone();
  thighR.position.set(0.09, -0.02 * ABDOU_HEIGHT, 0);
  hips.add(thighR);

  const shinR = new THREE.Bone();
  shinR.position.set(0, -0.22 * ABDOU_HEIGHT, 0);
  thighR.add(shinR);

  const boneList = [
    hips,
    spine,
    chest,
    head,
    upperArmL,
    foreArmL,
    upperArmR,
    foreArmR,
    thighL,
    shinL,
    thighR,
    shinR,
  ];

  const skinnedMesh = new THREE.SkinnedMesh(cachedAbdou.geometry, cachedAbdou.material);
  skinnedMesh.castShadow = true;
  skinnedMesh.receiveShadow = true;
  skinnedMesh.frustumCulled = false;

  skinnedMesh.add(hips);
  skinnedMesh.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(boneList);
  skinnedMesh.bind(skeleton);

  root.add(skinnedMesh);

  return {
    root,
    skinnedMesh,
    bones: {
      hips,
      spine,
      chest,
      head,
      upperArmL,
      foreArmL,
      upperArmR,
      foreArmR,
      thighL,
      shinL,
      thighR,
      shinR,
    },
    baseHipsY,
  };
}
