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
  butterWall: new THREE.MeshStandardMaterial({
    color: 0xe3c782,
    normalMap: stuccoNormal,
    normalScale: wallNormalScale,
    roughness: 0.86,
  }),
  ivoryTrim: new THREE.MeshStandardMaterial({
    color: 0xf2ece1,
    normalMap: stuccoNormal,
    normalScale: wallNormalScale,
    roughness: 0.78,
  }),
  louverWhite: new THREE.MeshStandardMaterial({
    color: 0xf6f3ec,
    roughness: 0.65,
  }),
  arcadeDeep: new THREE.MeshStandardMaterial({
    color: 0x26211c,
    roughness: 0.92,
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
  whiteTrunk: new THREE.MeshStandardMaterial({ color: 0xe6eaef, roughness: 0.92 }),
  ficusBark: new THREE.MeshStandardMaterial({ color: 0x3b2d22, roughness: 0.94 }),
  ficusLeaf: new THREE.MeshStandardMaterial({ color: 0x204725, roughness: 0.78 }),
  ficusLeafLight: new THREE.MeshStandardMaterial({ color: 0x2c5c31, roughness: 0.74 }),
  silverPole: new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.82 }),
  lampGlow: new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xfde68a,
    emissiveIntensity: 2.2,
  }),
};

let ficusLeafTex: THREE.CanvasTexture | null = null;
function ensureFicusLeafTexture() {
  if (ficusLeafTex) return;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#19381d';
  ctx.fillRect(0, 0, size, size);

  const shades = ['#122915', '#1d4222', '#26532b', '#2f6535', '#153019'];
  for (let i = 0; i < 950; i++) {
    const lx = (i * 193) % size;
    const ly = (i * 317) % size;
    const rx = 5 + (i % 5);
    const ry = 3 + (i % 4);
    ctx.fillStyle = shades[i % shades.length];
    ctx.beginPath();
    ctx.ellipse(lx, ly, rx, ry, (i % 7) * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }

  ficusLeafTex = new THREE.CanvasTexture(canvas);
  ficusLeafTex.colorSpace = THREE.SRGBColorSpace;
  ficusLeafTex.wrapS = THREE.RepeatWrapping;
  ficusLeafTex.wrapT = THREE.RepeatWrapping;
  ficusLeafTex.repeat.set(3, 1);
  ficusLeafTex.needsUpdate = true;

  mats.ficusLeaf.map = ficusLeafTex;
  mats.ficusLeaf.color.setHex(0xffffff);
  mats.ficusLeaf.needsUpdate = true;
  mats.ficusLeafLight.map = ficusLeafTex;
  mats.ficusLeafLight.color.setHex(0xd6f0d8);
  mats.ficusLeafLight.needsUpdate = true;
}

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
  style: 'historic' | 'modern' | 'coastal' | 'kharouba' | 'french';
  wallColor?: 'cream' | 'white' | 'ochre' | 'sand' | 'butter';
  signLabel?: string;
}

function addIronRailingSegment(
  group: THREE.Group,
  x: number,
  y: number,
  z: number,
  len: number,
  rotY = 0
) {
  const railGroup = new THREE.Group();
  railGroup.position.set(x, y, z);
  railGroup.rotation.y = rotY;

  const topRail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.05, 0.05), mats.darkIron);
  topRail.position.y = 0.62;
  const midRail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.035, 0.035), mats.darkIron);
  midRail.position.y = 0.08;
  railGroup.add(topRail, midRail);

  const count = Math.max(2, Math.round(len / 0.24));
  for (let i = 0; i <= count; i++) {
    const bx = -len / 2 + (i / count) * len;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.56, 0.03), mats.darkIron);
    bar.position.set(bx, 0.34, 0);
    railGroup.add(bar);
  }
  group.add(railGroup);
}

function addCurvedBowBalcony(
  group: THREE.Group,
  x: number,
  y: number,
  z: number,
  rotY = 0
) {
  const bow = new THREE.Group();
  bow.position.set(x, y, z);
  bow.rotation.y = rotY;

  const radius = 0.84;
  // Semi-circular limestone slab projecting outward (+Z in local frame)
  const slab = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius * 0.96, 0.14, 14, 1, false, -Math.PI / 2, Math.PI),
    mats.ivoryTrim
  );
  bow.add(slab);

  // Sculpted underside bowl console
  const bowl = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.82, 0.18, 0.42, 12, 1, false, -Math.PI / 2, Math.PI),
    mats.ivoryTrim
  );
  bowl.position.y = -0.26;
  bow.add(bowl);

  // Semi-circular wrought-iron top & bottom ring + vertical pickets
  const topRing = new THREE.Mesh(
    new THREE.TorusGeometry(radius - 0.04, 0.028, 6, 16, Math.PI),
    mats.darkIron
  );
  topRing.rotation.x = Math.PI / 2;
  topRing.position.y = 0.64;
  bow.add(topRing);

  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * Math.PI;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.58, 0.03), mats.darkIron);
    bar.position.set(Math.cos(a) * (radius - 0.04), 0.35, Math.sin(a) * (radius - 0.04));
    bow.add(bar);
  }

  group.add(bow);
}

function buildFrenchHaussmannBuilding(opts: BuildingOptions): THREE.Group {
  const { width, depth, wallColor = 'butter', signLabel } = opts;
  const height = Math.max(opts.height, 13.4);
  const group = new THREE.Group();

  const wallMat =
    wallColor === 'white'
      ? mats.whiteWall
      : wallColor === 'cream'
      ? mats.creamWall
      : wallColor === 'ochre'
      ? mats.ochreWall
      : wallColor === 'sand'
      ? mats.sandWall
      : mats.butterWall;

  // 1. Primary golden stucco residential mass
  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), wallMat);
  mainBody.position.y = height / 2;
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  group.add(mainBody);

  // 2. Ground-floor limestone colonnade arcade (front +Z and corner ends ±X)
  const arcadeH = 4.15;
  const cols = Math.max(3, Math.floor(width / 2.85));
  const bayStep = (width - 1.4) / cols;

  // Stone rusticated ground piers + arched transoms on +Z street facade
  const arcadeSoffit = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.16, 0.34, depth + 0.16),
    mats.ivoryTrim
  );
  arcadeSoffit.position.y = arcadeH;
  group.add(arcadeSoffit);

  for (let c = 0; c <= cols; c++) {
    const px = -(width - 1.4) / 2 + c * bayStep;
    const pier = new THREE.Mesh(new THREE.BoxGeometry(0.62, arcadeH, 0.44), mats.ivoryTrim);
    pier.position.set(px, arcadeH / 2, depth / 2 + 0.06);
    pier.castShadow = true;
    group.add(pier);

    if (c < cols) {
      const bayCenter = px + bayStep / 2;
      const archRecess = new THREE.Mesh(
        new THREE.BoxGeometry(bayStep - 0.62, arcadeH - 0.55, 0.2),
        mats.arcadeDeep
      );
      archRecess.position.set(bayCenter, (arcadeH - 0.55) / 2, depth / 2 - 0.02);
      const shopDoor = new THREE.Mesh(
        new THREE.BoxGeometry(bayStep - 0.9, 2.55, 0.14),
        mats.windowGlass
      );
      shopDoor.position.set(bayCenter, 1.32, depth / 2 + 0.02);
      // Curved ivory arch spandrel blocks flanking the top of the bay
      const archKey = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.44, 0.24), mats.ivoryTrim);
      archKey.position.set(bayCenter, arcadeH - 0.32, depth / 2 + 0.12);
      group.add(archRecess, shopDoor, archKey);
    }
  }

  // Side corner arches on ±X ends so approaching runner sees full corner arcade
  [-1, 1].forEach((side) => {
    const sx = side * (width / 2 + 0.05);
    const sideRecess = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, arcadeH - 0.65, 2.5),
      mats.arcadeDeep
    );
    sideRecess.position.set(sx - side * 0.05, (arcadeH - 0.65) / 2, depth * 0.12);
    const sideGlass = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 2.5, 2.1),
      mats.windowGlass
    );
    sideGlass.position.set(sx, 1.3, depth * 0.12);
    const sidePierF = new THREE.Mesh(new THREE.BoxGeometry(0.42, arcadeH, 0.58), mats.ivoryTrim);
    sidePierF.position.set(sx, arcadeH / 2, depth / 2 - 0.28);
    const sidePierB = new THREE.Mesh(new THREE.BoxGeometry(0.42, arcadeH, 0.58), mats.ivoryTrim);
    sidePierB.position.set(sx, arcadeH / 2, -depth * 0.22);
    group.add(sideRecess, sideGlass, sidePierF, sidePierB);
  });

  // 3. Rusticated ivory corner quoins & vertical Beaux-Arts pilasters
  for (let qy = arcadeH + 0.42; qy < height - 0.55; qy += 0.62) {
    [-1, 1].forEach((side) => {
      const quoin = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.34, 0.68), mats.ivoryTrim);
      quoin.position.set(side * (width / 2 - 0.16), qy, depth / 2 - 0.16);
      group.add(quoin);
    });
  }

  // Sculpted Beaux-Arts corner pilaster + top medallion reliefs
  [-1, 1].forEach((side) => {
    const pilX = side * (width / 2 - 0.85);
    const pil = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, height - arcadeH - 0.5, 0.18),
      mats.ivoryTrim
    );
    pil.position.set(pilX, (height + arcadeH) / 2, depth / 2 + 0.04);
    const medallion = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.72, 0.22),
      mats.ivoryTrim
    );
    medallion.position.set(pilX, height - 1.35, depth / 2 + 0.07);
    group.add(pil, medallion);
  });

  // 4. Upper floors: continuous stringcourses, tall shuttered French windows & wrought-iron balconies
  const upperFloors = Math.max(3, Math.floor((height - arcadeH - 0.6) / 3.0));
  const floorHeight = (height - arcadeH - 0.85) / upperFloors;

  for (let f = 0; f < upperFloors; f++) {
    const fyBase = arcadeH + 0.25 + f * floorHeight;
    const winY = fyBase + floorHeight * 0.48;

    // Continuous wrapped horizontal limestone belt course
    const belt = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.28, 0.18, depth + 0.28),
      mats.ivoryTrim
    );
    belt.position.y = fyBase;
    group.add(belt);

    // Long continuous projecting balcony on middle & top floors (like photo)
    const hasContinuousBalcony = f >= 1;
    if (hasContinuousBalcony) {
      const balSlab = new THREE.Mesh(
        new THREE.BoxGeometry(width - 1.7, 0.14, 0.62),
        mats.ivoryTrim
      );
      balSlab.position.set(0, fyBase + 0.08, depth / 2 + 0.31);
      group.add(balSlab);

      addIronRailingSegment(group, 0, fyBase + 0.14, depth / 2 + 0.59, width - 1.8);

      // Sculpted limestone console corbel brackets under balcony
      for (let b = 0; b <= cols; b++) {
        const bx = -(width - 2.2) / 2 + (b / cols) * (width - 2.2);
        const corbel = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 0.44), mats.ivoryTrim);
        corbel.position.set(bx, fyBase - 0.12, depth / 2 + 0.22);
        group.add(corbel);
      }
    }

    // Front French windows + white louvered double shutters
    for (let c = 0; c < cols; c++) {
      const cx = -(width - 2.2) / 2 + (cols === 1 ? 0 : (c / (cols - 1)) * (width - 2.2));
      const isCornerBay = c === 0 || c === cols - 1;

      const architrave = new THREE.Mesh(
        new THREE.BoxGeometry(1.18, 2.02, 0.14),
        mats.ivoryTrim
      );
      architrave.position.set(cx, winY, depth / 2 + 0.02);
      const glass = new THREE.Mesh(
        new THREE.BoxGeometry(0.92, 1.82, 0.16),
        mats.windowGlass
      );
      glass.position.set(cx, winY, depth / 2 + 0.04);
      const lintel = new THREE.Mesh(
        new THREE.BoxGeometry(1.36, 0.2, 0.22),
        mats.ivoryTrim
      );
      lintel.position.set(cx, winY + 1.06, depth / 2 + 0.06);

      // Open crisp white French louvered shutters
      const shL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.84, 0.12), mats.louverWhite);
      shL.position.set(cx - 0.68, winY, depth / 2 + 0.06);
      const shR = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.84, 0.12), mats.louverWhite);
      shR.position.set(cx + 0.68, winY, depth / 2 + 0.06);
      group.add(architrave, glass, lintel, shL, shR);

      // Signature semi-circular curved bow balconies on corner bays & top floor
      if (isCornerBay && (f === upperFloors - 1 || f === 1)) {
        addCurvedBowBalcony(group, cx, fyBase + 0.08, depth / 2 + 0.02, 0);
      } else if (f === 0 && isCornerBay) {
        // Piano nobile carved limestone balustrade at corner
        const balu = new THREE.Mesh(
          new THREE.BoxGeometry(1.36, 0.54, 0.2),
          mats.ivoryTrim
        );
        balu.position.set(cx, fyBase + 0.34, depth / 2 + 0.14);
        group.add(balu);
      }
    }

    // Side corner return windows + curved bow balcony on ±X faces (directly visible while running!)
    [-1, 1].forEach((side) => {
      const sx = side * (width / 2);
      const sz = depth * 0.12;
      const rotY = side > 0 ? Math.PI / 2 : -Math.PI / 2;

      const sFrame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.98, 1.16), mats.ivoryTrim);
      sFrame.position.set(sx + side * 0.02, winY, sz);
      const sGlass = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.78, 0.9), mats.windowGlass);
      sGlass.position.set(sx + side * 0.04, winY, sz);
      const sSh1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.8, 0.26), mats.louverWhite);
      sSh1.position.set(sx + side * 0.06, winY, sz - 0.66);
      const sSh2 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.8, 0.26), mats.louverWhite);
      sSh2.position.set(sx + side * 0.06, winY, sz + 0.66);
      group.add(sFrame, sGlass, sSh1, sSh2);

      if (f === upperFloors - 1) {
        addCurvedBowBalcony(group, sx + side * 0.02, fyBase + 0.08, sz, rotY);
      } else if (f === 1) {
        const sideSlab = new THREE.Mesh(
          new THREE.BoxGeometry(0.54, 0.14, 1.75),
          mats.ivoryTrim
        );
        sideSlab.position.set(sx + side * 0.27, fyBase + 0.08, sz);
        group.add(sideSlab);
        addIronRailingSegment(group, sx + side * 0.52, fyBase + 0.14, sz, 1.65, rotY);
      }
    });
  }

  // 5. Grand projecting dentil cornice & stepped stone roof parapet
  const mainCornice = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.72, 0.42, depth + 0.72),
    mats.ivoryTrim
  );
  mainCornice.position.y = height - 0.12;
  group.add(mainCornice);

  // Rhythmic dentil brackets under main cornice
  const dentilCount = Math.floor(width / 0.85);
  for (let d = 0; d <= dentilCount; d++) {
    const dx = -width / 2 + (d / dentilCount) * width;
    const dentil = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 0.3), mats.ivoryTrim);
    dentil.position.set(dx, height - 0.42, depth / 2 + 0.18);
    group.add(dentil);
  }

  const parapetWall = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.22, 0.72, depth + 0.22),
    wallMat
  );
  parapetWall.position.y = height + 0.42;
  const parapetCap = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.34, 0.16, depth + 0.34),
    mats.ivoryTrim
  );
  parapetCap.position.y = height + 0.84;
  group.add(parapetWall, parapetCap);

  // Subtle rooftop stair bulkhead / chimney
  const bulkhead = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.32, 1.15, depth * 0.32),
    wallMat
  );
  bulkhead.position.set(width * 0.15, height + 1.15, 0);
  group.add(bulkhead);

  if (signLabel) {
    let signMat = signMatCache.get(signLabel);
    if (!signMat) {
      const signTex = textureLibrary.getSignTexture(signLabel, '#182436', '#f8fafc');
      signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.35 });
      signMatCache.set(signLabel, signMat);
    }
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(Math.min(width * 0.56, 3.8), 0.72, 0.14),
      signMat
    );
    sign.position.set(0, 3.65, depth / 2 + 0.26);
    group.add(sign);
  }

  return group;
}

export function createMostaBuilding(opts: BuildingOptions): THREE.Group {
  const { width, depth, height, style, wallColor = 'cream', signLabel } = opts;
  const cacheKey = `${width}_${depth}_${height}_${style}_${wallColor}_${signLabel ?? ''}`;
  const cached = buildingProtoCache.get(cacheKey);
  if (cached) {
    return cached.clone(true);
  }

  if (style === 'french') {
    const frenchGroup = buildFrenchHaussmannBuilding(opts);
    const baked = bakeAndMergeGroup(frenchGroup);
    buildingProtoCache.set(cacheKey, baked);
    return baked.clone(true);
  }

  const group = new THREE.Group();

  const wallMat =
    wallColor === 'white'
      ? mats.whiteWall
      : wallColor === 'ochre'
      ? mats.ochreWall
      : wallColor === 'sand'
      ? mats.sandWall
      : wallColor === 'butter'
      ? mats.butterWall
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

  ensureFicusLeafTexture();
  const tree = new THREE.Group();

  // 1. Whitewashed chalky lower trunk (~1.45m)
  const whiteBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.165, 0.23, 1.48, 9),
    mats.whiteTrunk
  );
  whiteBase.position.y = 0.74;
  whiteBase.castShadow = true;
  tree.add(whiteBase);

  // 2. Dark woody upper trunk + splayed multi-forking goblet branches
  const upperTrunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.16, 0.62, 8),
    mats.ficusBark
  );
  upperTrunk.position.y = 1.76;
  upperTrunk.castShadow = true;
  tree.add(upperTrunk);

  const branches: { x: number; z: number; rotX: number; rotZ: number; len: number; r: number }[] = [
    { x: 0, z: 0.58, rotX: 0.62, rotZ: 0, len: 1.55, r: 0.095 },
    { x: 0, z: -0.58, rotX: -0.62, rotZ: 0, len: 1.55, r: 0.095 },
    { x: 0.34, z: 0.36, rotX: 0.42, rotZ: -0.38, len: 1.38, r: 0.08 },
    { x: -0.34, z: 0.36, rotX: 0.42, rotZ: 0.38, len: 1.38, r: 0.08 },
    { x: 0.34, z: -0.36, rotX: -0.42, rotZ: -0.38, len: 1.38, r: 0.08 },
    { x: -0.34, z: -0.36, rotX: -0.42, rotZ: 0.38, len: 1.38, r: 0.08 },
    { x: 0, z: 1.15, rotX: 0.88, rotZ: 0, len: 1.25, r: 0.065 },
    { x: 0, z: -1.15, rotX: -0.88, rotZ: 0, len: 1.25, r: 0.065 },
  ];
  branches.forEach((b) => {
    const limb = new THREE.Mesh(
      new THREE.CylinderGeometry(b.r * 0.62, b.r, b.len, 6),
      mats.ficusBark
    );
    limb.position.set(b.x, 2.48, b.z);
    limb.rotation.set(b.rotX, 0, b.rotZ);
    limb.castShadow = true;
    tree.add(limb);
  });

  // 3. Dense box-trimmed evergreen Ficus hedge crown (flat underside, crisp vertical walls)
  const mainHedge = new THREE.Mesh(
    new THREE.BoxGeometry(2.15, 1.72, 6.75),
    mats.ficusLeaf
  );
  mainHedge.position.y = 3.85;
  mainHedge.castShadow = true;
  mainHedge.receiveShadow = true;
  tree.add(mainHedge);

  const upperCrown = new THREE.Mesh(
    new THREE.BoxGeometry(1.88, 0.24, 6.45),
    mats.ficusLeafLight
  );
  upperCrown.position.y = 4.78;
  upperCrown.castShadow = true;
  tree.add(upperCrown);

  // Subtle organic leafy tufts along edges & top so trimmed hedge stays naturally lush
  const tufts: [number, number, number, number, number, number, boolean][] = [
    [-0.9, 3.8, -2.2, 0.42, 0.65, 0.72, false],
    [0.9, 3.9, 1.8, 0.42, 0.62, 0.75, true],
    [-0.85, 4.2, 0.6, 0.4, 0.58, 0.85, true],
    [0.85, 3.7, -1.2, 0.4, 0.56, 0.8, false],
    [0, 4.72, -2.1, 0.88, 0.34, 0.95, true],
    [0, 4.76, 0.2, 0.92, 0.36, 1.1, false],
    [0, 4.72, 2.2, 0.86, 0.34, 0.92, true],
  ];
  tufts.forEach(([tx, ty, tz, sx, sy, sz, light]) => {
    const puff = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1, 1),
      light ? mats.ficusLeafLight : mats.ficusLeaf
    );
    puff.scale.set(sx, sy, sz);
    puff.position.set(tx, ty, tz);
    tree.add(puff);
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
  if (ficusLeafTex) {
    ficusLeafTex.dispose();
    ficusLeafTex = null;
    mats.ficusLeaf.map = null;
    mats.ficusLeafLight.map = null;
  }
}
