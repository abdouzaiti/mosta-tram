import * as THREE from 'three';
import { bakeAndMergeGroup } from './BuildingGenerator';
import { textureLibrary } from './ProceduralTextures';

const flagUniforms = {
  uFlagTime: { value: 0 },
  uFlagSunDir: { value: new THREE.Vector3(-0.52, 0.34, -0.78).normalize() },
  uFlagSunColor: { value: new THREE.Color(0xfff1d6) },
};

let flagMat: THREE.MeshStandardMaterial | null = null;
let cableMat: THREE.MeshStandardMaterial | null = null;
const garlandCache = new Map<string, THREE.Group>();

function ensureMaterials() {
  if (!flagMat) {
    flagMat = new THREE.MeshStandardMaterial({
      map: textureLibrary.getAlgerianStreetFlagTexture(),
      roughness: 0.72,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    flagMat.customProgramCacheKey = () => 'algerian_street_flag_wind_v1';
    flagMat.onBeforeCompile = (shader) => {
      shader.uniforms.uFlagTime = flagUniforms.uFlagTime;
      shader.uniforms.uFlagSunDir = flagUniforms.uFlagSunDir;
      shader.uniforms.uFlagSunColor = flagUniforms.uFlagSunColor;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uFlagTime;
          varying vec3 vFlagWorldPos;
          varying vec3 vFlagWorldNormal;`
        )
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
          float nHang = clamp(1.0 - uv.y, 0.0, 1.0);
          float nPhase = position.x * 1.45 + position.z * 0.5;
          float nRippleX = cos(uFlagTime * 5.8 + uv.x * 5.4 - uv.y * 3.6 + nPhase) * 0.38 * nHang;
          float nRippleY = cos(uFlagTime * 2.5 + nPhase) * 0.26 * nHang;
          objectNormal = normalize(objectNormal + vec3(nRippleX, nRippleY, 0.0));`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float hang = clamp(1.0 - uv.y, 0.0, 1.0);
          vec4 flagWPos = modelMatrix * vec4(transformed, 1.0);
          float fPhase = flagWPos.x * 1.45 + flagWPos.z * 0.55;
          float breezeWave = sin(uFlagTime * 2.5 + fPhase) * 0.65
            + sin(uFlagTime * 4.4 + fPhase * 1.85 + uv.x * 2.8) * 0.35;
          float clothRipple = sin(uFlagTime * 5.8 + uv.x * 5.4 - uv.y * 3.6 + fPhase) * 0.042;
          float swingZ = (0.16 * breezeWave + clothRipple) * (hang * hang * 0.8 + hang * 0.2);
          float swayX = sin(uFlagTime * 1.85 + fPhase * 0.8) * 0.028 * hang;
          transformed.z += swingZ;
          transformed.x += swayX;
          transformed.y += abs(swingZ) * 0.14 * hang;`
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
          vFlagWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
          vFlagWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform vec3 uFlagSunDir;
          uniform vec3 uFlagSunColor;
          varying vec3 vFlagWorldPos;
          varying vec3 vFlagWorldNormal;`
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          vec3 sunN = normalize(uFlagSunDir);
          vec3 viewToFlag = normalize(vFlagWorldPos - cameraPosition);
          float sunTrans = pow(clamp(dot(viewToFlag, sunN), 0.0, 1.0), 2.2);
          float clothLit = clamp(abs(dot(normalize(vFlagWorldNormal), sunN)), 0.0, 1.0);
          totalEmissiveRadiance += diffuseColor.rgb * uFlagSunColor * (0.08 + 0.34 * sunTrans + 0.16 * clothLit);`
        );
    };
  }
  if (!cableMat) {
    cableMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.55,
      metalness: 0.65,
    });
  }
}

export function updateStreetFlagsAtmosphere(
  elapsed: number,
  sunDir: THREE.Vector3,
  sunColor: THREE.Color
) {
  flagUniforms.uFlagTime.value = elapsed;
  flagUniforms.uFlagSunDir.value.copy(sunDir).normalize();
  flagUniforms.uFlagSunColor.value.copy(sunColor);
}

function addSaggingWire(
  group: THREE.Group,
  xStart: number,
  xEnd: number,
  sagDrop: number,
  segments = 8
) {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const x = THREE.MathUtils.lerp(xStart, xEnd, t);
    const sag = 4 * t * (1 - t) * sagDrop;
    pts.push(new THREE.Vector3(x, -sag, 0));
  }
  for (let i = 0; i < segments; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, len, 4), cableMat!);
    wire.position.copy(a).addScaledVector(dir, 0.5);
    wire.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    group.add(wire);
  }
}

/**
 * Single overhead street line of small, clearly separated Algerian flags
 * clipped along a sagging cable and animated by coastal wind & sunlight.
 */
export function createAlgerianStreetFlagGarland(
  spanWidth = 15.0,
  variant: 0 | 1 | 2 = 0
): THREE.Group {
  const cacheKey = `line_${spanWidth.toFixed(1)}_${variant}`;
  const cached = garlandCache.get(cacheKey);
  if (cached) return cached.clone(true);

  ensureMaterials();
  const g = new THREE.Group();
  const halfSpan = spanWidth * 0.5;
  const sagDrop = 0.42;

  const wireTopYAt = (x: number) => {
    const u = THREE.MathUtils.clamp((x + halfSpan) / spanWidth, 0, 1);
    return -4 * u * (1 - u) * sagDrop;
  };

  // Single overhead support cable spanning building wall to building wall
  addSaggingWire(g, -halfSpan, halfSpan, sagDrop, 8);

  // Smaller, spaced-out flags along the single line
  const flagCount = variant === 2 ? 7 : 8;
  const usableSpan = Math.min(spanWidth - 2.0, 13.0);
  const flagW = 0.72;
  const flagH = 0.88;

  for (let i = 0; i < flagCount; i++) {
    const t = i / (flagCount - 1);
    const cx = THREE.MathUtils.lerp(-usableSpan * 0.5, usableSpan * 0.5, t);
    const topY = wireTopYAt(cx);

    const geo = new THREE.PlaneGeometry(flagW, flagH, 4, 4);
    const flag = new THREE.Mesh(geo, flagMat!);
    flag.position.set(cx, topY - flagH * 0.5, 0);
    // Subtle slight twist variation per hanging clip so they don't look robotic
    flag.rotation.y = (((i + variant) % 3) - 1) * 0.06;
    flag.castShadow = false;
    flag.receiveShadow = false;
    g.add(flag);

    // Small dark clip fastening the flag to the overhead wire
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.06), cableMat!);
    clip.position.set(cx, topY, 0);
    g.add(clip);
  }

  const baked = bakeAndMergeGroup(g);
  garlandCache.set(cacheKey, baked);
  return baked.clone(true);
}

export function disposeStreetFlagsCache() {
  garlandCache.forEach((group) => {
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).geometry.dispose();
      }
    });
  });
  garlandCache.clear();
  if (flagMat) {
    flagMat.dispose();
    flagMat = null;
  }
  if (cableMat) {
    cableMat.dispose();
    cableMat = null;
  }
}
