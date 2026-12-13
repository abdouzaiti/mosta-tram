import * as THREE from 'three';
import { SEA_LEVEL, TOTAL_CYCLE_METERS } from './MostaWorld';

const OCEAN_WIDTH = 377;
const OCEAN_LENGTH = 640;
const SEG_X = 112;
const SEG_Z = 160;
const STEP_Z = OCEAN_LENGTH / SEG_Z; // 4.0m exact snap grid prevents vertex swimming
const SHORE_X = -2.0;

/**
 * Single continuous world-space Mediterranean Ocean surface (zero segment seams):
 * - Follows player Z snapped to vertex grid STEP_Z so wave crests never swim
 * - 5-component Gerstner ocean swells evaluated purely in true world XZ coordinates
 * - High-frequency multi-octave animated ripple normal perturbation for GTA 5/6 sparkle
 * - Depth-based turquoise shallows -> emerald -> Mediterranean cobalt gradient + wave SSS
 * - Organic perforated shoreline swash & incoming surf whitecaps following curved corniche cliffs
 * - Soft depth-alpha feathering along Plage Les Sablettes golden beach slope
 */
export class MediterraneanOcean {
  public readonly mesh: THREE.Mesh;
  private material: THREE.ShaderMaterial;

  constructor() {
    const geo = this.createShoreDenseGrid();

    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: true,
      fog: false, // Fog matched seamlessly in fragment shader
      uniforms: {
        uTime: { value: 0 },
        uSunsetBlend: { value: 0 },
        uSkyZenithColor: { value: new THREE.Color(0x165a9e) },
        uSkyHorizonColor: { value: new THREE.Color(0xa6d2f0) },
        uFogColor: { value: new THREE.Color(0xb8dcf0) },
        uFogNear: { value: 115.0 },
        uFogFar: { value: 260.0 },
        uSunColor: { value: new THREE.Color(0xfff1cf) },
        uSunDir: { value: new THREE.Vector3(-0.46, 0.34, -0.85).normalize() },
        uCycleLen: { value: TOTAL_CYCLE_METERS },
        uSeaLevel: { value: SEA_LEVEL },
      },
      vertexShader: /* glsl */ `
        precision highp float;
        precision highp int;

        uniform float uTime;
        uniform float uSeaLevel;
        uniform float uCycleLen;

        varying vec3 vWorldPos;
        varying vec3 vMacroNormal;
        varying float vWaveHeight;

        float computeCornicheCurveX(float worldZ) {
          float w = mod(mod(-worldZ, uCycleLen) + uCycleLen, uCycleLen);
          if (w < 770.0 || w > 1298.0) return 0.0;
          float t = (w - 770.0) / 528.0;
          float env = smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(0.88, 0.96, t));
          return (6.2 + 5.4 * sin(t * 3.14159265 * 5.2 - 1.5707963)) * env;
        }

        // Smooth directional Gerstner wave accumulating height, horizontal chop & analytic derivatives
        void addGerstnerWave(
          vec2 posXZ,
          vec2 dir,
          float steepness,
          float wavelength,
          float speedScale,
          float ampScale,
          inout vec3 offset,
          inout vec3 tangentX,
          inout vec3 tangentZ
        ) {
          float k = 6.28318530718 / wavelength;
          float c = sqrt(9.8 / k) * speedScale;
          vec2 d = normalize(dir);
          float f = k * (dot(d, posXZ) - c * uTime);
          float a = (steepness / k) * ampScale;

          float sinF = sin(f);
          float cosF = cos(f);

          offset.x += d.x * (a * cosF);
          offset.y += a * sinF;
          offset.z += d.y * (a * cosF);

          float wa = k * a;
          tangentX += vec3(-d.x * d.x * wa * sinF, d.x * wa * cosF, -d.x * d.y * wa * sinF);
          tangentZ += vec3(-d.x * d.y * wa * sinF, d.y * wa * cosF, -d.y * d.y * wa * sinF);
        }

        void main() {
          vec4 baseWorld = modelMatrix * vec4(position, 1.0);
          vec2 xz = baseWorld.xz;

          // Gently attenuate deep-water vertical swell height near the shore & beach slope
          float localX = xz.x - computeCornicheCurveX(xz.y);
          float shoreAtten = mix(0.28, 1.0, smoothstep(-19.0, -48.0, localX));

          vec3 offset = vec3(0.0);
          vec3 tangentX = vec3(1.0, 0.0, 0.0);
          vec3 tangentZ = vec3(0.0, 0.0, 1.0);

          // 5 layered Mediterranean swells propagating predominantly shoreward (+X)
          addGerstnerWave(xz, vec2(0.95, 0.31), 0.14, 24.0, 0.85, shoreAtten, offset, tangentX, tangentZ);
          addGerstnerWave(xz, vec2(0.88, -0.47), 0.12, 16.5, 0.95, shoreAtten, offset, tangentX, tangentZ);
          addGerstnerWave(xz, vec2(0.98, 0.14), 0.11, 10.5, 1.08, shoreAtten * 0.95 + 0.12, offset, tangentX, tangentZ);
          addGerstnerWave(xz, vec2(0.76, 0.65), 0.08, 6.8, 1.15, shoreAtten * 0.8 + 0.15, offset, tangentX, tangentZ);
          addGerstnerWave(xz, vec2(0.62, -0.78), 0.06, 4.4, 1.25, 0.65, offset, tangentX, tangentZ);

          vec3 displacedWorld = baseWorld.xyz + offset;
          vWorldPos = displacedWorld;
          vWaveHeight = offset.y;
          vMacroNormal = normalize(cross(tangentZ, tangentX));

          gl_Position = projectionMatrix * viewMatrix * vec4(displacedWorld, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        precision highp int;

        uniform float uTime;
        uniform float uSunsetBlend;
        uniform vec3 uSkyZenithColor;
        uniform vec3 uSkyHorizonColor;
        uniform vec3 uFogColor;
        uniform float uFogNear;
        uniform float uFogFar;
        uniform vec3 uSunColor;
        uniform vec3 uSunDir;
        uniform float uCycleLen;
        uniform float uSeaLevel;

        varying vec3 vWorldPos;
        varying vec3 vMacroNormal;
        varying float vWaveHeight;

        float computeCornicheCurveX(float w) {
          if (w < 770.0 || w > 1298.0) return 0.0;
          float t = (w - 770.0) / 528.0;
          float env = smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(0.88, 0.96, t));
          return (6.2 + 5.4 * sin(t * 3.14159265 * 5.2 - 1.5707963)) * env;
        }

        // Fast seamless value noise for organic sea-foam & wind ripples (zero blocky artifacts)
        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float valueNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
            mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        float fbmFoam(vec2 p) {
          float s = 0.0;
          float a = 0.52;
          mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
          for (int i = 0; i < 4; i++) {
            s += a * valueNoise(p);
            p = rot * p * 2.08 + vec2(3.7, 1.9);
            a *= 0.48;
          }
          return s;
        }

        // High-detail animated liquid micro-ripple normal field (6 wavelets across multiple scales)
        vec3 computeMicroRippleNormal(vec2 p, float distToCam) {
          float detailFade = 1.0 - smoothstep(28.0, 175.0, distToCam);
          vec2 slope = vec2(0.0);

          // Mid-scale wind chop
          float t1 = uTime * 1.45;
          slope += vec2(cos(p.x * 1.35 + p.y * 0.55 - t1), sin(p.x * 1.35 + p.y * 0.55 - t1)) * 0.045;
          float t2 = uTime * 1.82;
          slope += vec2(cos(p.x * 1.9 - p.y * 1.25 - t2), -cos(p.x * 1.9 - p.y * 1.25 - t2)) * 0.04;

          // Fine crisp sparkling surface facets visible near camera (GTA 5 surface shimmer)
          if (detailFade > 0.02) {
            float t3 = uTime * 2.55;
            float p3 = p.x * 3.8 + p.y * 2.1 - t3;
            slope += vec2(cos(p3), sin(p3 * 0.85)) * 0.048 * detailFade;

            float t4 = uTime * 3.1;
            float p4 = p.x * 5.6 - p.y * 4.2 + t4;
            slope += vec2(sin(p4), -cos(p4)) * 0.038 * detailFade;

            float t5 = uTime * 3.8;
            float p5 = p.x * 9.2 + p.y * 7.4 - t5;
            slope += vec2(cos(p5), sin(p5)) * 0.026 * detailFade;
          }

          return normalize(vec3(-slope.x, 1.0, -slope.y));
        }

        void main() {
          vec3 camVec = cameraPosition - vWorldPos;
          float viewDist = length(camVec);
          vec3 V = camVec / max(viewDist, 0.0001);

          // Combine analytic Gerstner wave normal with scrolling multi-scale micro-ripples
          vec3 microN = computeMicroRippleNormal(vWorldPos.xz, viewDist);
          vec3 N = normalize(vec3(
            vMacroNormal.x + microN.x * 0.82,
            vMacroNormal.y * microN.y,
            vMacroNormal.z + microN.z * 0.82
          ));

          // Cyclic zone distance w in [0, 2112) along Mostaganem coast (safe positive modulo)
          float w = mod(mod(-vWorldPos.z, uCycleLen) + uCycleLen, uCycleLen);
          // 1 inside sandy Plage Les Sablettes bay (528..770m, smoothly feathered across both edges)
          float sablettesMask =
            smoothstep(512.0, 542.0, w) * (1.0 - smoothstep(754.0, 788.0, w));

          // Shift shore reference by road curve along Route du Littoral
          float curveX = computeCornicheCurveX(w);
          float localShoreX = vWorldPos.x - curveX;

          // Analytical sloped sandy beach height in Sablettes for crystal shallow-water refraction & swash
          float shoreCurve = sin(vWorldPos.z * 0.045) * 0.85 + cos(vWorldPos.z * 0.019) * 0.55;
          float sandTopY = -0.30 - ((-13.6 - (vWorldPos.x - shoreCurve)) / 30.4) * 3.05;
          float rawBeachDepth = (uSeaLevel + vWaveHeight) - sandTopY;
          float beachDepth = max(rawBeachDepth, 0.0);

          // Unified effective coastal depth (shallow near seawall/sand/cliffs, deep offshore)
          float wallShallow = clamp((-localShoreX - 18.0) * 0.14, 0.0, 4.5);
          float effDepth = mix(wallShallow + 0.55, beachDepth, sablettesMask);

          // 1. GTA 5 / GTA 6 Beer-Lambert water absorption colors
          vec3 shallowAqua = mix(vec3(0.06, 0.62, 0.63), vec3(0.09, 0.54, 0.58), uSunsetBlend);
          vec3 midTeal = mix(vec3(0.015, 0.34, 0.52), vec3(0.025, 0.28, 0.48), uSunsetBlend);
          vec3 deepCobalt = mix(vec3(0.012, 0.14, 0.30), vec3(0.018, 0.11, 0.26), uSunsetBlend);

          float tMid = 1.0 - exp(-effDepth * 0.68);
          float tDeep = smoothstep(-28.0, -95.0, localShoreX);
          vec3 bodyColor = mix(shallowAqua, midTeal, tMid);
          bodyColor = mix(bodyColor, deepCobalt, tDeep * 0.88);

          // Subtle caustic light shimmer visible in shallow clear beach water
          float caustic = smoothstep(0.55, 0.92, fbmFoam(vWorldPos.xz * 0.85 + vec2(uTime * 0.45, -uTime * 0.32)));
          bodyColor += vec3(0.06, 0.24, 0.22) * caustic * (1.0 - tMid) * sablettesMask;

          // 2. Wave-crest Emerald Subsurface Scattering (SSS)
          vec3 sunDir = normalize(uSunDir);
          vec3 H_sss = normalize(sunDir + N * 0.45);
          float sssView = pow(clamp(dot(V, -H_sss), 0.0, 1.0), 3.2);
          float crestMask = smoothstep(-0.04, 0.26, vWaveHeight);
          vec3 sssTint = mix(vec3(0.04, 0.58, 0.52), vec3(0.14, 0.64, 0.54), uSunsetBlend);
          bodyColor += sssTint * sssView * (0.35 + crestMask * 0.75) * 0.65;

          // 3. Schlick Fresnel + Dynamic SkyDome Reflection
          float NoV = clamp(dot(N, V), 0.0, 1.0);
          float fresnel = 0.035 + 0.965 * pow(1.0 - NoV, 4.4);
          vec3 R = reflect(-V, N);
          float reflElev = clamp(R.y, 0.0, 1.0);
          vec3 skyRefl = mix(uSkyHorizonColor, uSkyZenithColor, pow(reflElev, 0.52));

          // Golden horizon reflection path under the sun
          float sunReflDot = max(dot(R, sunDir), 0.0);
          skyRefl += uSunColor * pow(sunReflDot, 10.0) * (0.28 + uSunsetBlend * 0.48);

          vec3 color = mix(bodyColor, skyRefl, clamp(fresnel * 0.92, 0.0, 0.94));

          // 4. Dual-lobe crisp solar specular glitter path
          vec3 H = normalize(V + sunDir);
          float NoH = max(dot(N, H), 0.0);
          float sharpGlint = pow(NoH, 360.0) * (3.4 + uSunsetBlend * 1.2);
          float broadSheen = pow(NoH, 42.0) * (0.28 + uSunsetBlend * 0.38);
          color += uSunColor * (sharpGlint + broadSheen);

          // 5. Organic perforated sea-foam along shore swash & breaking wave crests
          float foamNoiseA = fbmFoam(vWorldPos.xz * vec2(0.45, 0.32) + vec2(uTime * 0.28, -uTime * 0.11));
          float foamNoiseB = fbmFoam(vWorldPos.xz * vec2(1.15, 0.95) - vec2(uTime * 0.42, uTime * 0.18));
          float lacyPattern = smoothstep(0.36, 0.72, foamNoiseA * 0.62 + foamNoiseB * 0.48);

          // Rhythmic incoming surf curl pulsing onto shore & curved cliffs
          float swashPhase = sin(localShoreX * 0.52 + uTime * 1.75 + vWorldPos.z * 0.07);
          float shoreBandSalamandre = (1.0 - smoothstep(-19.5, -26.2, localShoreX)) * (1.0 - sablettesMask);
          float shoreSwashSablettes =
            (1.0 - smoothstep(0.0, 0.42, beachDepth)) *
            smoothstep(-0.04, 0.04, rawBeachDepth) *
            sablettesMask;

          float breakerZone =
            smoothstep(-44.0, -29.0, localShoreX) *
            (1.0 - smoothstep(-25.5, -20.5, localShoreX));
          float waveCrestFoam =
            breakerZone * smoothstep(0.03, 0.19, vWaveHeight + swashPhase * 0.08);

          float rockSurfFoam = shoreBandSalamandre * (0.35 + 0.65 * smoothstep(-0.2, 0.8, swashPhase));
          float foamAmount = clamp(
            (rockSurfFoam * 0.78 + waveCrestFoam * 0.72 + shoreSwashSablettes * 0.95) *
              (0.32 + 0.85 * lacyPattern),
            0.0,
            0.94
          );

          vec3 foamCol = mix(vec3(0.92, 0.97, 1.0), uSunColor * 0.35 + vec3(0.72, 0.78, 0.82), uSunsetBlend * 0.55);
          color = mix(color, foamCol, foamAmount);

          // 6. Soft shallow-water alpha feathering over Sablettes wet sand (zero polygon cut!)
          float sablettesAlpha = smoothstep(-0.03, 0.24, rawBeachDepth + foamAmount * 0.05);
          float alpha = mix(1.0, sablettesAlpha, sablettesMask);

          // 7. Seamless match to scene horizon fog
          float fogFactor = smoothstep(uFogNear, uFogFar, viewDist);
          color = mix(color, uFogColor, fogFactor);

          gl_FragColor = vec4(color, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });

    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.position.set(0, SEA_LEVEL, -120);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }

  /**
   * Builds a shore-dense XZ grid (0.8m spacing near beach/seawall, expanding smoothly toward horizon)
   * with exact positive +Y face winding.
   */
  private createShoreDenseGrid(): THREE.BufferGeometry {
    const vertsX = SEG_X + 1;
    const vertsZ = SEG_Z + 1;
    const positions = new Float32Array(vertsX * vertsZ * 3);
    const uvs = new Float32Array(vertsX * vertsZ * 2);

    let pIdx = 0;
    let uvIdx = 0;
    for (let iz = 0; iz <= SEG_Z; iz++) {
      const v = iz / SEG_Z;
      const z = (v - 0.5) * OCEAN_LENGTH;
      for (let ix = 0; ix <= SEG_X; ix++) {
        const u = ix / SEG_X;
        const x = SHORE_X - OCEAN_WIDTH * (0.22 * u + 0.78 * u * u);

        positions[pIdx++] = x;
        positions[pIdx++] = 0;
        positions[pIdx++] = z;

        uvs[uvIdx++] = u;
        uvs[uvIdx++] = v;
      }
    }

    const indices: number[] = [];
    for (let iz = 0; iz < SEG_Z; iz++) {
      for (let ix = 0; ix < SEG_X; ix++) {
        const a = iz * vertsX + ix;
        const b = a + 1;
        const c = a + vertsX + 1;
        const d = a + vertsX;
        indices.push(a, b, d);
        indices.push(b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  public update(
    elapsed: number,
    playerZ: number,
    zenith: THREE.Color,
    horizon: THREE.Color,
    fogColor: THREE.Color,
    sunCol: THREE.Color,
    sunElevation: number,
    sunsetBlend: number
  ) {
    // Snap Z to exact vertex row step so ocean mesh slides invisibly without vertex jitter
    const snappedZ = Math.round((playerZ - 120) / STEP_Z) * STEP_Z;
    this.mesh.position.z = snappedZ;

    const u = this.material.uniforms;
    u.uTime.value = elapsed;
    u.uSunsetBlend.value = sunsetBlend;
    u.uSkyZenithColor.value.copy(zenith);
    u.uSkyHorizonColor.value.copy(horizon);
    u.uFogColor.value.copy(fogColor);
    u.uSunColor.value.copy(sunCol);
    u.uSunDir.value.set(-0.52, sunElevation, -0.78).normalize();
  }

  public dispose() {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
