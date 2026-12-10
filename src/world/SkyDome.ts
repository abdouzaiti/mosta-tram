import * as THREE from 'three';

/**
 * Physically-inspired Mediterranean Sky Dome with Rayleigh/Mie horizon scattering,
 * solar corona glare, and drifting procedural cirrus/cumulus cloud wisps.
 */
export class SkyDome {
  public readonly mesh: THREE.Mesh;
  private material: THREE.ShaderMaterial;

  constructor() {
    const geo = new THREE.SphereGeometry(235, 32, 20);
    this.material = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uZenithColor: { value: new THREE.Color(0x165a9e) },
        uHorizonColor: { value: new THREE.Color(0xa6d2f0) },
        uGroundHaze: { value: new THREE.Color(0xc9dfed) },
        uSunColor: { value: new THREE.Color(0xfff1cf) },
        uSunDir: { value: new THREE.Vector3(-0.42, 0.28, -0.86).normalize() },
      },
      vertexShader: `
        precision highp float;
        precision highp int;
        varying vec3 vWorldDir;
        void main() {
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        precision highp float;
        precision highp int;
        uniform float uTime;
        uniform vec3 uZenithColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uGroundHaze;
        uniform vec3 uSunColor;
        uniform vec3 uSunDir;
        varying vec3 vWorldDir;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash(i);
          float b = hash(i + vec2(1.0, 0.0));
          float c = hash(i + vec2(0.0, 1.0));
          float d = hash(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float amp = 0.5;
          for (int i = 0; i < 4; i++) {
            v += amp * noise(p);
            p *= 2.05;
            amp *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, -1.0, 1.0);

          // Rayleigh vertical sky blend
          vec3 sky = mix(uHorizonColor, uZenithColor, pow(clamp(h, 0.0, 1.0), 0.55));
          if (h < 0.0) {
            sky = mix(uHorizonColor, uGroundHaze, clamp(-h * 4.0, 0.0, 1.0));
          }

          // Mie solar scattering & crisp solar disc
          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
          float mieHalo = pow(sunDot, 10.0) * 0.42 + pow(sunDot, 90.0) * 0.65;
          float sunCore = smoothstep(0.9975, 0.9992, sunDot) * 2.2;
          sky += uSunColor * (mieHalo + sunCore);

          // Realistic layered high-altitude clouds
          if (h > 0.03) {
            vec2 cloudUv = dir.xz / (h + 0.18) * 1.4 + vec2(uTime * 0.008, uTime * 0.004);
            float c = fbm(cloudUv);
            float cloudMask = smoothstep(0.50, 0.78, c) * smoothstep(0.03, 0.22, h);
            vec3 cloudCol = mix(vec3(0.95, 0.97, 1.0), uSunColor, pow(sunDot, 4.0) * 0.55);
            sky = mix(sky, cloudCol, cloudMask * 0.65);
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
    sunElevation: number
  ) {
    this.mesh.position.copy(playerPos);
    this.material.uniforms.uTime.value = elapsed;
    this.material.uniforms.uZenithColor.value.copy(zenith);
    this.material.uniforms.uHorizonColor.value.copy(horizon);
    this.material.uniforms.uGroundHaze.value.copy(horizon);
    this.material.uniforms.uSunColor.value.copy(sunCol);
    this.material.uniforms.uSunDir.value
      .set(-0.46, sunElevation, -0.85)
      .normalize();
  }

  public dispose() {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
