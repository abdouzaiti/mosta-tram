import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { textureLibrary } from './ProceduralTextures';

const stuccoNormal = textureLibrary.getStuccoNormalMap();
const wallNormalScale = new THREE.Vector2(0.45, 0.45);

const mats = {
  creamWall: new THREE.MeshStandardMaterial({
    color: 0xe6dbc9,
    normalMap: stuccoNormal,
    normalScale: wallNormalScale,
    roughness: 0.86,
  }),
  whiteWall: new THREE.MeshStandardMaterial({
    color: 0xedeae4,
    normalMap: stuccoNormal,
    normalScale: wallNormalScale,
    roughness: 0.82,
  }),
  ochreWall: new THREE.MeshStandardMaterial({
    color: 0xcfad82,
    normalMap: stuccoNormal,
    normalScale: wallNormalScale,
    roughness: 0.88,
  }),
  sandWall: new THREE.MeshStandardMaterial({
    color: 0xd9c4a3,
    normalMap: stuccoNormal,
    normalScale: wallNormalScale,
    roughness: 0.86,
  }),
  terracotta: new THREE.MeshStandardMaterial({ color: 0xb85639, roughness: 0.78 }),
  mintShop: new THREE.MeshStandardMaterial({ color: 0x157a5b, roughness: 0.7 }),
  skyAccent: new THREE.MeshStandardMaterial({ color: 0x0c7bb3, roughness: 0.55, metalness: 0.15 }),
  darkIron: new THREE.MeshStandardMaterial({ color: 0x1a202c, roughness: 0.4, metalness: 0.75 }),
  windowGlass: new THREE.MeshPhysicalMaterial({
    color: 0x142436,
    roughness: 0.06,
    metalness: 0.7,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.85,
  }),
  windowFrame: new THREE.MeshStandardMaterial({ color: 0x2d3748, roughness: 0.5, metalness: 0.35 }),
  shutterBlue: new THREE.MeshStandardMaterial({ color: 0x26648e, roughness: 0.72 }),
  shutterGreen: new THREE.MeshStandardMaterial({ color: 0x28664b, roughness: 0.72 }),
  palmTrunk: new THREE.MeshStandardMaterial({ color: 0x6b4f35, roughness: 0.94 }),
  palmRing: new THREE.MeshStandardMaterial({ color: 0x4f3925, roughness: 0.96 }),
  palmLeaf: new THREE.MeshStandardMaterial({
    color: 0x2f6833,
    roughness: 0.62,
    side: THREE.DoubleSide,
  }),
  whiteTrunk: new THREE.MeshStandardMaterial({ color: 0xe2e6eb, roughness: 0.9 }),
  ficusLeaf: new THREE.MeshStandardMaterial({ color: 0x25592b, roughness: 0.72 }),
  ficusLeafLight: new THREE.MeshStandardMaterial({ color: 0x36733b, roughness: 0.68 }),
  silverPole: new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.82 }),
  lampGlow: new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xfde68a,
    emissiveIntensity: 2.2,
  }),
};

const signMatCache = new Map<string, THREE.MeshStandardMaterial>();
const buildingProtoCache = new Map<string, THREE.Group>();
const palmProtoCache = new Map<string, THREE.Group>();
let boulevardTreeProto: THREE.Group | null = null;
const streetlightProtos = new Map<boolean, THREE.Group>();

/**
 * Merges all static sub-meshes inside `source` into one mesh per material
 * and disposes the intermediate sub-geometries so draw calls drop by ~10-15x.
 */
export function bakeAndMergeGroup(source: THREE.Group): THREE.Group {
  source.updateMatrixWorld(true);
  const buckets = new Map<
    THREE.Material,
    { geos: THREE.BufferGeometry[]; castShadow: boolean; receiveShadow: boolean }
  >();
  const sourceGeosToDispose = new Set<THREE.BufferGeometry>();

  source.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    if (!mat || !mesh.geometry) return;

    sourceGeosToDispose.add(mesh.geometry);
    const nonIndexed = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    nonIndexed.applyMatrix4(mesh.matrixWorld);

    // Normalize attribute keys so mergeGeometries never fails across primitives
    for (const attrName of Object.keys(nonIndexed.attributes)) {
      if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
        nonIndexed.deleteAttribute(attrName);
      }
    }

    let bucket = buckets.get(mat);
    if (!bucket) {
      bucket = { geos: [], castShadow: false, receiveShadow: false };
      buckets.set(mat, bucket);
    }
    bucket.geos.push(nonIndexed);
    if (mesh.castShadow) bucket.castShadow = true;
    if (mesh.receiveShadow) bucket.receiveShadow = true;
  });

  for (const g of sourceGeosToDispose) {
    g.dispose();
  }

  const baked = new THREE.Group();
  for (const [mat, bucket] of buckets.entries()) {
    if (bucket.geos.length === 0) continue;
    const mergedGeo =
      bucket.geos.length === 1 ? bucket.geos[0] : mergeGeometries(bucket.geos, false);
    if (bucket.geos.length > 1) {
      for (const g of bucket.geos) g.dispose();
    }
    if (!mergedGeo) continue;
    mergedGeo.computeBoundingSphere();

    const mergedMesh = new THREE.Mesh(mergedGeo, mat);
    mergedMesh.castShadow = bucket.castShadow;
    mergedMesh.receiveShadow = bucket.receiveShadow;
    mergedMesh.matrixAutoUpdate = false;
    mergedMesh.updateMatrix();
    baked.add(mergedMesh);
  }

  return baked;
}

export interface BuildingOptions {
  width: number;
  depth: number;
  height: number;
  style: 'historic' | 'modern' | 'coastal' | 'kharouba';
  wallColor?: 'cream' | 'white' | 'ochre' | 'sand';
  signLabel?: string;
}

export function createMostaBuilding(opts: BuildingOptions): THREE.Group {
  const { width, depth, height, style, wallColor = 'cream', signLabel } = opts;
  const cacheKey = `${width}_${depth}_${height}_${style}_${wallColor}_${signLabel ?? ''}`;
  const cached = buildingProtoCache.get(cacheKey);
  if (cached) {
    return cached.clone(true);
  }

  const group = new THREE.Group();

  const wallMat =
    wallColor === 'white'
      ? mats.whiteWall
      : wallColor === 'ochre'
      ? mats.ochreWall
      : wallColor === 'sand'
      ? mats.sandWall
      : mats.creamWall;

  // 1. Primary architectural mass with textured plaster/ashlar normals
  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), wallMat);
  mainBody.position.y = height / 2;
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  group.add(mainBody);

  // Stone plinth / ground-level dado band
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.14, 0.75, depth + 0.14),
    mats.sandWall
  );
  plinth.position.y = 0.375;
  group.add(plinth);

  // 2. Sculpted roof cornice + parapet wall
  const cornice = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.42, 0.42, depth + 0.42),
    mats.creamWall
  );
  cornice.position.y = height + 0.18;
  group.add(cornice);

  // Rooftop mechanical room, AC condensers & Algerian water tanks
  if (height > 8) {
    const penthouse = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.4, 1.35, depth * 0.4),
      mats.whiteWall
    );
    penthouse.position.set(-width * 0.1, height + 0.85, 0);
    penthouse.castShadow = true;
    group.add(penthouse);

    const acBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.7, 0.65),
      mats.silverPole
    );
    acBox.position.set(width * 0.25, height + 0.55, depth * 0.15);
    group.add(acBox);

    if (style !== 'kharouba') {
      const tank = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.45, 0.95, 10),
        mats.skyAccent
      );
      tank.position.set(width * 0.25, height + 0.75, -depth * 0.2);
      group.add(tank);
    }
  }

  // 3. Recessed reflective windows, frames, shutters & iron balconies
  const floors = Math.max(2, Math.floor(height / 3.2));
  const cols = Math.max(2, Math.floor(width / 2.6));
  const shutterMat = style === 'historic' ? mats.shutterBlue : mats.shutterGreen;

  for (let f = 1; f < floors; f++) {
    const fy = 2.2 + f * 3.0;
    if (fy > height - 1.3) break;

    for (let c = 0; c < cols; c++) {
      const cx = -width * 0.34 + (cols === 1 ? 0 : (c / (cols - 1)) * (width * 0.68));

      // Outer window casing & lintel
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.62, 0.14), mats.windowFrame);
      frame.position.set(cx, fy, depth / 2 + 0.01);
      group.add(frame);

      const glass = new THREE.Mesh(new THREE.BoxGeometry(0.98, 1.44, 0.16), mats.windowGlass);
      glass.position.set(cx, fy, depth / 2 + 0.025);
      group.add(glass);

      // Louvered shutters
      if (style === 'historic' || style === 'coastal') {
        const shL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.48, 0.16), shutterMat);
        shL.position.set(cx - 0.72, fy, depth / 2 + 0.04);
        const shR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.48, 0.16), shutterMat);
        shR.position.set(cx + 0.72, fy, depth / 2 + 0.04);
        group.add(shL, shR);
      }

      // Wrought-iron balcony with top handrail & vertical balusters
      if (f % 2 === 1 && style !== 'kharouba') {
        const balSlab = new THREE.Mesh(
          new THREE.BoxGeometry(1.52, 0.12, 0.58),
          mats.creamWall
        );
        balSlab.position.set(cx, fy - 0.8, depth / 2 + 0.26);
        const topRail = new THREE.Mesh(
          new THREE.BoxGeometry(1.52, 0.07, 0.07),
          mats.darkIron
        );
        topRail.position.set(cx, fy - 0.25, depth / 2 + 0.52);
        group.add(balSlab, topRail);

        for (let b = -2; b <= 2; b++) {
          const bar = new THREE.Mesh(
            new THREE.BoxGeometry(0.04, 0.52, 0.04),
            mats.darkIron
          );
          bar.position.set(cx + b * 0.32, fy - 0.51, depth / 2 + 0.52);
          group.add(bar);
        }
      }
    }
  }

  // Kharouba modern architectural brise-soleil shading fins
  if (style === 'kharouba') {
    for (let f = 1; f < floors; f++) {
      const fy = 3.2 + f * 3.0;
      if (fy > height - 0.6) break;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(width + 0.24, 0.14, 0.6), mats.skyAccent);
      fin.position.set(0, fy, depth / 2 + 0.24);
      group.add(fin);
    }
  }

  // 4. Ground-floor storefronts, awnings & signage
  const shopMat =
    style === 'coastal'
      ? mats.terracotta
      : style === 'modern'
      ? mats.mintShop
      : mats.skyAccent;

  const awning = new THREE.Mesh(new THREE.BoxGeometry(width * 0.9, 0.22, 1.35), shopMat);
  awning.position.set(0, 3.05, depth / 2 + 0.56);
  awning.rotation.x = 0.24;
  group.add(awning);

  if (signLabel) {
    let signMat = signMatCache.get(signLabel);
    if (!signMat) {
      const signTex = textureLibrary.getSignTexture(signLabel, '#0f1f30', '#f8fafc');
      signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.35 });
      signMatCache.set(signLabel, signMat);
    }
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(Math.min(width * 0.78, 4.4), 0.82, 0.14),
      signMat
    );
    sign.position.set(0, 3.55, depth / 2 + 0.12);
    group.add(sign);
  }

  for (let c = 0; c < Math.max(1, cols - 1); c++) {
    const sx =
      -width * 0.25 + (cols <= 2 ? width * 0.25 : (c / Math.max(1, cols - 2)) * width * 0.5);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.65, 2.55, 0.16), mats.windowGlass);
    door.position.set(sx, 1.28, depth / 2 + 0.02);
    group.add(door);
  }

  const baked = bakeAndMergeGroup(group);
  buildingProtoCache.set(cacheKey, baked);
  return baked.clone(true);
}

export function createPalmTree(height = 8.8): THREE.Group {
  const key = height.toFixed(1);
  const cached = palmProtoCache.get(key);
  if (cached) {
    return cached.clone(true);
  }

  const palm = new THREE.Group();

  // Ringed natural curved palm trunk
  const segments = 7;
  const segH = height / segments;
  let offsetX = 0;
  for (let i = 0; i < segments; i++) {
    const rBot = 0.28 - i * 0.022;
    const rTop = 0.24 - i * 0.022;
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop, rBot, segH + 0.1, 8),
      i % 2 === 0 ? mats.palmTrunk : mats.palmRing
    );
    seg.position.set(offsetX, segH * i + segH / 2, 0);
    seg.rotation.z = -0.035 * i;
    seg.castShadow = true;
    palm.add(seg);
    offsetX += 0.045 * i;
  }

  // Crown of 11 multi-segment drooping palm fronds
  const crown = new THREE.Group();
  crown.position.set(offsetX, height, 0);

  for (let i = 0; i < 11; i++) {
    const frondGroup = new THREE.Group();
    frondGroup.rotation.y = (i / 11) * Math.PI * 2 + (i % 2) * 0.15;

    const inner = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.05, 1.85), mats.palmLeaf);
    inner.position.set(0, 0.28, 0.9);
    inner.rotation.x = -0.25;
    inner.castShadow = true;

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.38, 1.65, 4), mats.palmLeaf);
    tip.scale.set(1.2, 1, 0.18);
    tip.position.set(0, 0.08, 2.35);
    tip.rotation.x = 1.95;

    frondGroup.add(inner, tip);
    crown.add(frondGroup);
  }
  palm.add(crown);

  const baked = bakeAndMergeGroup(palm);
  palmProtoCache.set(key, baked);
  return baked.clone(true);
}

export function createBoulevardTree(): THREE.Group {
  if (boulevardTreeProto) {
    return boulevardTreeProto.clone(true);
  }

  const tree = new THREE.Group();

  const whiteBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.28, 1.9, 9),
    mats.whiteTrunk
  );
  whiteBase.position.y = 0.95;
  whiteBase.castShadow = true;
  tree.add(whiteBase);

  const upperTrunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.21, 1.3, 8),
    mats.palmTrunk
  );
  upperTrunk.position.y = 2.45;
  tree.add(upperTrunk);

  const canopyOffsets: [number, number, number, number, boolean][] = [
    [0, 3.65, 0, 1.6, false],
    [-0.9, 3.3, 0.55, 1.25, true],
    [0.95, 3.4, -0.45, 1.25, false],
    [0.2, 4.35, 0.3, 1.2, true],
    [-0.3, 3.55, -0.75, 1.15, true],
  ];
  canopyOffsets.forEach(([x, y, z, r, light]) => {
    const bush = new THREE.Mesh(
      new THREE.IcosahedronGeometry(r, 1),
      light ? mats.ficusLeafLight : mats.ficusLeaf
    );
    bush.position.set(x, y, z);
    bush.castShadow = true;
    tree.add(bush);
  });

  boulevardTreeProto = bakeAndMergeGroup(tree);
  return boulevardTreeProto.clone(true);
}

export function createCoastalStreetlight(facingLeft = false): THREE.Group {
  const cached = streetlightProtos.get(facingLeft);
  if (cached) {
    return cached.clone(true);
  }

  const lamp = new THREE.Group();
  const dir = facingLeft ? -1 : 1;

  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.12, 6.2, 8),
    mats.silverPole
  );
  pole.position.y = 3.1;
  pole.rotation.z = dir * -0.09;
  lamp.add(pole);

  const arm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.06, 1.7, 6),
    mats.silverPole
  );
  arm.position.set(dir * 0.9, 6.1, 0);
  arm.rotation.z = dir * 1.18;
  lamp.add(arm);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.1, 0.3), mats.lampGlow);
  head.position.set(dir * 1.6, 6.35, 0);
  lamp.add(head);

  const baked = bakeAndMergeGroup(lamp);
  streetlightProtos.set(facingLeft, baked);
  return baked.clone(true);
}

export function disposeBuildingGeneratorCache() {
  const disposeGroup = (g: THREE.Group) => {
    g.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).geometry.dispose();
      }
    });
  };
  buildingProtoCache.forEach(disposeGroup);
  buildingProtoCache.clear();
  palmProtoCache.forEach(disposeGroup);
  palmProtoCache.clear();
  if (boulevardTreeProto) {
    disposeGroup(boulevardTreeProto);
    boulevardTreeProto = null;
  }
  streetlightProtos.forEach(disposeGroup);
  streetlightProtos.clear();
  signMatCache.forEach((m) => m.dispose());
  signMatCache.clear();
}
