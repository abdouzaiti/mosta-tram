import * as THREE from 'three';

/**
 * Generates an outdoor Mediterranean coastal IBL environment cubemap via PMREMGenerator.
 * Replaces sterile indoor studio reflections with realistic azure sky, turquoise sea,
 * warm coastal sand bounce, and bright solar highlights on vehicles, glass, metal, and asphalt.
 */
export function createMediterraneanEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const envScene = new THREE.Scene();
  const disposables: { dispose: () => void }[] = [];

  // 1. Sky + coastal ground dome
  const domeGeo = new THREE.SphereGeometry(20, 24, 16);
  const pos = domeGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cTop = new THREE.Color(0x1f6fc4);
  const cHorizon = new THREE.Color(0xbce4fa);
  const cSea = new THREE.Color(0x137396);
  const cLand = new THREE.Color(0xc9b08e);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const len = Math.sqrt(x * x + y * y + z * z) || 1;
    const ny = y / len;
    const nx = x / len;

    if (ny >= 0) {
      tmp.copy(cHorizon).lerp(cTop, Math.pow(ny, 0.55));
    } else {
      // -X side reflects turquoise Mediterranean sea, +X side reflects warm sand/limestone city
      const seaWeight = THREE.MathUtils.clamp(-nx * 0.5 + 0.5, 0, 1);
      const groundCol = tmp.copy(cLand).lerp(cSea, seaWeight);
      tmp.copy(cHorizon).lerp(groundCol, Math.min(1, Math.pow(-ny, 0.45) * 1.4));
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  domeGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const domeMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.BackSide,
  });
  const dome = new THREE.Mesh(domeGeo, domeMat);
  envScene.add(dome);
  disposables.push(domeGeo, domeMat);

  // 2. Solar reflection hotspot (aligned with (-0.52, 0.42, -0.78))
  const sunGeo = new THREE.SphereGeometry(2.4, 12, 10);
  const sunMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(12, 10.8, 8.8) });
  const sunDisc = new THREE.Mesh(sunGeo, sunMat);
  sunDisc.position.set(-10.4, 8.4, -15.6);
  envScene.add(sunDisc);
  disposables.push(sunGeo, sunMat);

  // 3. Soft sunlit cloud bounce cards overhead for crisp metallic/glass specular bands
  const cloudGeo = new THREE.PlaneGeometry(14, 7);
  const cloudMatA = new THREE.MeshBasicMaterial({
    color: new THREE.Color(2.4, 2.5, 2.7),
    side: THREE.DoubleSide,
  });
  const cloudA = new THREE.Mesh(cloudGeo, cloudMatA);
  cloudA.position.set(4, 14, -4);
  cloudA.lookAt(0, 0, 0);
  envScene.add(cloudA);

  const cloudMatB = new THREE.MeshBasicMaterial({
    color: new THREE.Color(1.8, 2.0, 2.3),
    side: THREE.DoubleSide,
  });
  const cloudB = new THREE.Mesh(cloudGeo, cloudMatB);
  cloudB.position.set(-8, 12, 6);
  cloudB.lookAt(0, 0, 0);
  envScene.add(cloudB);
  disposables.push(cloudGeo, cloudMatA, cloudMatB);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTexture = pmrem.fromScene(envScene, 0.035).texture;
  pmrem.dispose();
  for (const item of disposables) item.dispose();

  return envTexture;
}
