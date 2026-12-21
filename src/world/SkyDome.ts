import * as THREE from 'three';

/**
 * Physically-inspired Mediterranean Sky Dome with Rayleigh/Mie atmospheric scattering,
 * realistic limb-darkened sun & solar corona glare, and sunlit 3D-shaded cumulus clouds.
 */
export class SkyDome {
  public readonly mesh: THREE.Mesh;
  private material: THREE.ShaderMaterial;

  constructor() {
    const geo = new THREE.SphereGeometry(245, 24, 14);
    this.material = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uSunsetBlend: { value: 0 },
        uZenithColor: { value: new THREE.Color(0x165a9e) },
        uHorizonColor: { value: new THREE.Color(0xa6d2f0) },
        uGroundHaze: { value: new THREE.Color(0xc9dfed) },
        uSunColor: { value: new THREE.Color(0xfff1cf) },
        uSunDir: { value: new THREE.Vector3(-0.52, 0.34, -0.78).normalize() },
      },
      vertexShader: /* glsl */ `
        precision highp float;
        precision highp int;
        varying vec3 vWorldDir;
        void main() {
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        precision highp int;
        uniform float uTime;
        uniform float uSunsetBlend;
        uniform vec3 uZenithColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uGroundHaze;
        uniform vec3 uSunColor;
        uniform vec3 uSunDir;
        varying vec3 vWorldDir;

        float hash(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 34.23);
          return fract(p.x * p.y);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float amp = 0.52;
          mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
          for (int i = 0; i < 3; i++) {
            v += amp * noise(p);
            p = rot * p * 2.04 + vec2(2.3, 1.7);
            amp *= 0.48;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          vec3 sunDir = normalize(uSunDir);
          float h = clamp(dir.y, -1.0, 1.0);

          // Multi-layer Rayleigh sky scattering gradient
          float elevT = pow(clamp(h, 0.0, 1.0), 0.52);
          vec3 sky = mix(uHorizonColor, uZenithColor, elevT);

          // Warm horizon atmospheric dust belt & golden sunset scatter
          float horizonBand = exp(-max(h, 0.0) * 11.0);
          vec3 warmHorizon = mix(vec3(0.95, 0.98, 1.0), vec3(1.0, 0.72, 0.45), uSunsetBlend);
          sky = mix(sky, warmHorizon, horizonBand * (0.22 + 0.35 * uSunsetBlend));

          if (h < 0.0) {
            sky = mix(uHorizonColor, uGroundHaze, clamp(-h * 4.5, 0.0, 1.0));
          }

          // Physical Mie scattering + bright inner corona + crisp limb-darkened sun disc
          float sunDot = max(dot(dir, sunDir), 0.0);
          float wideMie = pow(sunDot, 5.5) * (0.24 + 0.28 * uSunsetBlend);
          float innerCorona = pow(sunDot, 38.0) * 0.52;
          float solarBloom = pow(sunDot, 220.0) * 1.1;
          float sunDisc = smoothstep(0.9981, 0.9994, sunDot);
          float sunCoreGlow = smoothstep(0.9990, 0.9999, sunDot);

          vec3 coronaTint = mix(uSunColor, vec3(1.0, 0.82, 0.54), uSunsetBlend * 0.65);
          sky += coronaTint * (wideMie + innerCorona + solarBloom);
          sky += mix(uSunColor * 2.4, vec3(1.0, 0.99, 0.95) * 3.8, sunCoreGlow) * sunDisc;

          // Sunlit Mediterranean cumulus clouds with shaded bases & silver-gold backlit edges
          if (h > 0.025) {
            vec2 cloudUv = dir.xz / (h + 0.16) * 1.32 + vec2(uTime * 0.0075, uTime * 0.0038);
            float c = fbm(cloudUv);
            float cSunSide = fbm(cloudUv + sunDir.xz * 0.075);

            float cloudDensity = smoothstep(0.49, 0.77, c);
            float horizonFade = smoothstep(0.025, 0.23, h);
            float alpha = cloudDensity * horizonFade * 0.74;

            // Lighting contrast across cloud puffs (lit crest vs cool shadowed underside)
            float crestLight = clamp((c - cSunSide) * 3.2 + 0.58, 0.0, 1.0);
            float silverLining = pow(sunDot, 7.0) * (1.0 - cloudDensity * 0.45);

            vec3 cloudShadow = mix(uZenithColor * 0.55 + vec3(0.36, 0.42, 0.52), vec3(0.76, 0.56, 0.58), uSunsetBlend * 0.6);
            vec3 cloudLit = mix(vec3(0.99, 0.99, 1.0), uSunColor * 1.15, 0.35 + uSunsetBlend * 0.48);
            vec3 cloudCol = mix(cloudShadow, cloudLit, crestLight);
            cloudCol += uSunColor * silverLining * 0.68;

            sky = mix(sky, cloudCol, alpha);
          }

          gl_FragColor = vec4(sky, 1.0);
        }
      `,
    });

    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.frustumCulled = false;
  }

  public update(
    elapsed: number,
    playerPos: THREE.Vector3,
    zenith: THREE.Color,
    horizon: THREE.Color,
    sunCol: THREE.Color,
    sunElevation: number,
    sunsetBlend = 0
  ) {
    this.mesh.position.copy(playerPos);
    const u = this.material.uniforms;
    u.uTime.value = elapsed;
    u.uSunsetBlend.value = sunsetBlend;
    u.uZenithColor.value.copy(zenith);
    u.uHorizonColor.value.copy(horizon);
    u.uGroundHaze.value.copy(horizon);
    u.uSunColor.value.copy(sunCol);
    u.uSunDir.value.set(-0.52, sunElevation, -0.78).normalize();
  }

  public dispose() {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
