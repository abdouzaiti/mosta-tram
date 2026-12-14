import * as THREE from 'three';
import { bakeAndMergeGroup } from './BuildingGenerator';
import { textureLibrary } from './ProceduralTextures';

let portProto: THREE.Group | null = null;
let mastFlagMat: THREE.MeshStandardMaterial | null = null;

// Port masonry, rock armor & harbor materials
const quayConcreteMat = new THREE.MeshStandardMaterial({ color: 0xc9c2b6, roughness: 0.9 });
const quayApronDarkMat = new THREE.MeshStandardMaterial({ color: 0x8d8880, roughness: 0.94 });
const seawallCapMat = new THREE.MeshStandardMaterial({ color: 0xe3ddd2, roughness: 0.84 });
const rockGreyMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.96 });
const rockWarmMat = new THREE.MeshStandardMaterial({ color: 0xb6a48e, roughness: 0.96 });
const rockBasaltMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.92 });
const lighthouseWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
const lighthouseGreenMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.45 });
const lighthouseRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
const beaconGreenGlowMat = new THREE.MeshStandardMaterial({
  color: 0xbbf7d0,
  emissive: 0x22c55e,
  emissiveIntensity: 2.2,
});
const beaconRedGlowMat = new THREE.MeshStandardMaterial({
  color: 0xfecaca,
  emissive: 0xef4444,
  emissiveIntensity: 2.2,
});

// Authentic Algerian Chalutiers & Botiyat materials
const hullWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.42 });
const hullBlueMat = new THREE.MeshStandardMaterial({ color: 0x1651a8, roughness: 0.48 });
const hullNavyMat = new THREE.MeshStandardMaterial({ color: 0x162742, roughness: 0.52 });
const hullGreenMat = new THREE.MeshStandardMaterial({ color: 0x157a47, roughness: 0.48 });
const hullRedMat = new THREE.MeshStandardMaterial({ color: 0xc82828, roughness: 0.48 });
const hullSkyMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.46 });
const deckWoodMat = new THREE.MeshStandardMaterial({ color: 0x8c5a33, roughness: 0.84 });
const cabinWindowMat = new THREE.MeshPhysicalMaterial({
  color: 0x0f1f30,
  roughness: 0.1,
  metalness: 0.65,
  clearcoat: 0.9,
});
const steelMastMat = new THREE.MeshStandardMaterial({
  color: 0x334155,
  roughness: 0.42,
  metalness: 0.72,
});
const tireRubberMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.92 });
const crateOrangeMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.78 });
const netAmberMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.92 });
const shipGreyMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.52, metalness: 0.25 });

function ensurePortFlagMat() {
  if (!mastFlagMat) {
    mastFlagMat = new THREE.MeshStandardMaterial({
      map: textureLibrary.getAlgerianStreetFlagTexture(),
      roughness: 0.72,
      side: THREE.DoubleSide,
    });
  }
}

/**
 * Authentic Algerian Chalutier / Sardinier fishing trawler (~10.5m x 3.4m):
 * - Flared hull (white bottom + vivid cobalt blue / navy / green upper sheer)
 * - Hanging black tire fenders & wooden gunwale rail
 * - White forward wheelhouse (passerelle) with wraparound dark windows & orange lifebuoy
 * - Aft A-frame steel gantry, diagonal cargo derrick boom, stacked orange fish crates & nets
 * - Algerian masthead pennant
 */
function buildAlgerianChalutier(
  upperColor: 'blue' | 'navy' | 'green' = 'blue',
  scale = 1.0
): THREE.Group {
  ensurePortFlagMat();
  const boat = new THREE.Group();

  const upperMat =
    upperColor === 'navy'
      ? hullNavyMat
      : upperColor === 'green'
      ? hullGreenMat
      : hullBlueMat;

  const shape = new THREE.Shape();
  shape.moveTo(0, 5.2);
  shape.bezierCurveTo(1.25, 3.8, 1.65, 1.4, 1.62, -1.8);
  shape.bezierCurveTo(1.58, -3.9, 1.35, -4.9, 1.05, -5.1);
  shape.lineTo(-1.05, -5.1);
  shape.bezierCurveTo(-1.35, -4.9, -1.58, -3.9, -1.62, -1.8);
  shape.bezierCurveTo(-1.65, 1.4, -1.25, 3.8, 0, 5.2);

  const lowerGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.95,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.08,
    bevelSegments: 1,
    curveSegments: 6,
  });
  lowerGeo.rotateX(Math.PI / 2);
  lowerGeo.translate(0, 0.72, 0);
  const lowerHull = new THREE.Mesh(lowerGeo, hullWhiteMat);
  lowerHull.castShadow = true;
  lowerHull.receiveShadow = true;
  boat.add(lowerHull);

  const upperGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.65,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.04,
    bevelSegments: 1,
    curveSegments: 6,
  });
  upperGeo.rotateX(Math.PI / 2);
  upperGeo.translate(0, 1.36, 0);
  const upperHull = new THREE.Mesh(upperGeo, upperMat);
  upperHull.scale.set(1.03, 1.0, 1.02);
  upperHull.castShadow = true;
  boat.add(upperHull);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.12, 8.6), deckWoodMat);
  deck.position.set(0, 1.38, -0.35);
  boat.add(deck);

  [-1.56, 1.56].forEach((sx) => {
    const capRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 7.6), hullWhiteMat);
    capRail.position.set(sx, 1.52, -0.65);
    boat.add(capRail);

    [-2.4, -0.5, 1.4].forEach((fz) => {
      const tire = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.09, 6, 8), tireRubberMat);
      tire.rotation.y = Math.PI / 2;
      tire.position.set(sx + (sx > 0 ? 0.12 : -0.12), 0.78, fz);
      boat.add(tire);
    });
  });

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.65, 2.35), hullWhiteMat);
  cabin.position.set(0, 2.22, 1.15);
  cabin.castShadow = true;
  boat.add(cabin);

  const cabinRoof = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.14, 2.65), upperMat);
  cabinRoof.position.set(0, 3.08, 1.15);
  boat.add(cabinRoof);

  const frontWin = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.56, 2.42), cabinWindowMat);
  frontWin.position.set(0, 2.55, 1.18);
  const sideWin = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.52, 1.65), cabinWindowMat);
  sideWin.position.set(0, 2.55, 1.12);
  boat.add(frontWin, sideWin);

  const buoy = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.07, 6, 10), crateOrangeMat);
  buoy.rotation.y = Math.PI / 2;
  buoy.position.set(-1.12, 2.02, 1.15);
  boat.add(buoy);

  [-0.78, 0.78].forEach((mx) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 3.4, 6), hullBlueMat);
    leg.position.set(mx, 3.45, 0.25);
    leg.rotation.z = mx > 0 ? 0.22 : -0.22;
    leg.castShadow = true;
    boat.add(leg);
  });
  const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.25, 6), steelMastMat);
  crossbar.rotation.z = Math.PI / 2;
  crossbar.position.set(0, 4.95, 0.25);
  const topPole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 1.4, 6), steelMastMat);
  topPole.position.set(0, 5.55, 0.25);
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 3.8, 6), hullWhiteMat);
  boom.position.set(0, 3.55, -1.35);
  boom.rotation.x = -0.82;
  boat.add(crossbar, topPole, boom);

  for (let c = 0; c < 4; c++) {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.36, 0.85), crateOrangeMat);
    crate.position.set(-0.55 + (c % 2) * 0.95, 1.62 + Math.floor(c / 2) * 0.36, -1.85);
    crate.rotation.y = (c % 2) * 0.14;
    boat.add(crate);
  }
  const netPile = new THREE.Mesh(new THREE.IcosahedronGeometry(0.95, 0), netAmberMat);
  netPile.scale.set(1.25, 0.58, 1.35);
  netPile.position.set(0.25, 1.78, -3.25);
  boat.add(netPile);

  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.58), mastFlagMat!);
  flag.position.set(0, 5.82, -0.2);
  flag.rotation.y = Math.PI / 2;
  boat.add(flag);

  boat.scale.setScalar(scale);
  return boat;
}

/**
 * Authentic small open wooden Algerian fishing boat ("Botiya / Flouka", ~5.0m x 1.75m).
 */
function buildAlgerianBotiya(
  trimColor: 'blue' | 'sky' | 'red' | 'green' = 'blue',
  scale = 1.0
): THREE.Group {
  const boat = new THREE.Group();
  const trimMat =
    trimColor === 'sky'
      ? hullSkyMat
      : trimColor === 'red'
      ? hullRedMat
      : trimColor === 'green'
      ? hullGreenMat
      : hullBlueMat;

  const shape = new THREE.Shape();
  shape.moveTo(0, 2.55);
  shape.bezierCurveTo(0.62, 1.7, 0.86, 0.4, 0.82, -1.2);
  shape.lineTo(0.68, -2.3);
  shape.lineTo(-0.68, -2.3);
  shape.lineTo(-0.82, -1.2);
  shape.bezierCurveTo(-0.86, 0.4, -0.62, 1.7, 0, 2.55);

  const hullGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.56,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.05,
    bevelSegments: 1,
    curveSegments: 5,
  });
  hullGeo.rotateX(Math.PI / 2);
  hullGeo.translate(0, 0.48, 0);
  const hull = new THREE.Mesh(hullGeo, hullWhiteMat);
  hull.castShadow = true;
  boat.add(hull);

  const trimGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.16,
    bevelEnabled: false,
    curveSegments: 5,
  });
  trimGeo.rotateX(Math.PI / 2);
  trimGeo.translate(0, 0.6, 0);
  const trim = new THREE.Mesh(trimGeo, trimMat);
  trim.scale.set(1.04, 1.0, 1.02);
  boat.add(trim);

  [-1.1, 0.0, 1.0].forEach((tz) => {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.08, 0.28), deckWoodMat);
    bench.position.set(0, 0.56, tz);
    boat.add(bench);
  });

  const motor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.46, 0.42), tireRubberMat);
  motor.position.set(0, 0.66, -2.42);
  const netBundle = new THREE.Mesh(new THREE.IcosahedronGeometry(0.36, 0), netAmberMat);
  netBundle.scale.set(1.1, 0.65, 1.2);
  netBundle.position.set(0.15, 0.66, -0.55);
  boat.add(motor, netBundle);

  boat.scale.setScalar(scale);
  return boat;
}

/**
 * Larger steel harbor / coast-guard vessel docked along the long outer L-breakwater.
 */
function buildHarborServiceShip(): THREE.Group {
  const ship = new THREE.Group();

  const hull = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.4, 20.0), shipGreyMat);
  hull.position.set(0, 1.0, 0);
  hull.castShadow = true;
  const bow = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 2.2, 4.6, 4), shipGreyMat);
  bow.rotation.x = Math.PI / 2;
  bow.rotation.z = Math.PI / 4;
  bow.scale.set(1.0, 1.35, 0.65);
  bow.position.set(0, 1.05, 11.6);
  ship.add(hull, bow);

  const deck1 = new THREE.Mesh(new THREE.BoxGeometry(3.5, 1.8, 6.8), hullWhiteMat);
  deck1.position.set(0, 3.0, -1.2);
  deck1.castShadow = true;
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.4, 3.8), hullWhiteMat);
  bridge.position.set(0, 4.5, -0.4);
  bridge.castShadow = true;
  const winBand = new THREE.Mesh(new THREE.BoxGeometry(3.08, 0.5, 3.9), cabinWindowMat);
  winBand.position.set(0, 4.7, -0.4);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.18, 3.8, 6), hullWhiteMat);
  mast.position.set(0, 6.9, -0.6);
  const radar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.16, 0.25), steelMastMat);
  radar.position.set(0, 7.6, -0.6);
  ship.add(deck1, bridge, winBand, mast, radar);

  return ship;
}

/**
 * Harbor entrance lighthouse ("Feu d'entrée du port"): white square masonry tower + Green or Red lantern.
 */
function buildPortLighthouse(color: 'green' | 'red', tall: boolean): THREE.Group {
  const lh = new THREE.Group();
  const baseH = 2.6;
  const shaftH = tall ? 5.6 : 4.2;

  const base = new THREE.Mesh(new THREE.BoxGeometry(3.5, baseH, 3.5), lighthouseWhiteMat);
  base.position.y = baseH * 0.5;
  base.castShadow = true;
  base.receiveShadow = true;
  lh.add(base);

  const shaft = new THREE.Mesh(new THREE.BoxGeometry(1.75, shaftH, 1.75), lighthouseWhiteMat);
  shaft.position.y = baseH + shaftH * 0.5;
  shaft.castShadow = true;
  lh.add(shaft);

  const galleryY = baseH + shaftH;
  const gallery = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.36, 2.4),
    color === 'green' ? lighthouseGreenMat : lighthouseRedMat
  );
  gallery.position.y = galleryY + 0.16;
  lh.add(gallery);

  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.58, 0.58, 0.9, 10),
    color === 'green' ? beaconGreenGlowMat : beaconRedGlowMat
  );
  beacon.position.y = galleryY + 0.76;
  lh.add(beacon);

  const cap = new THREE.Mesh(
    new THREE.ConeGeometry(0.95, 0.76, 10),
    color === 'green' ? lighthouseGreenMat : lighthouseRedMat
  );
  cap.position.y = galleryY + 1.5;
  lh.add(cap);

  return lh;
}

function addBoulderRow(
  g: THREE.Group,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  count: number,
  jitterPerp: number,
  baseY: number,
  scale = 1.0
) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz) || 1;
  const px = -dz / len;
  const pz = dx / len;

  for (let i = 0; i < count; i++) {
    const t = count <= 1 ? 0.5 : i / (count - 1);
    const j = Math.sin(i * 13.7 + x0 * 0.4 + z0 * 0.3) * jitterPerp;
    const mat =
      i % 4 === 0 ? rockBasaltMat : i % 2 === 0 ? rockGreyMat : rockWarmMat;
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry((1.35 + (i % 3) * 0.36) * scale, 0),
      mat
    );
    rock.scale.set(1.28, 0.82, 1.24);
    rock.position.set(
      x0 + dx * t + px * j,
      baseY + ((i % 3) * 0.42 - 0.15) * scale,
      z0 + dz * t + pz * j
    );
    rock.rotation.set(i * 0.8, i * 1.4, i * 0.6);
    rock.castShadow = true;
    rock.receiveShadow = true;
    g.add(rock);
  }
}

function addBoulderCluster(
  g: THREE.Group,
  cx: number,
  cz: number,
  count: number,
  radiusX: number,
  radiusZ: number,
  baseY: number,
  scale = 1.0
) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + i * 0.5;
    const r = 0.25 + ((i * 37) % 10) * 0.08;
    const mat =
      i % 4 === 0 ? rockBasaltMat : i % 2 === 0 ? rockGreyMat : rockWarmMat;
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry((1.3 + (i % 3) * 0.38) * scale, 0),
      mat
    );
    rock.scale.set(1.3, 0.82, 1.25);
    rock.position.set(
      cx + Math.cos(a) * radiusX * r,
      baseY + (i % 3) * 0.42,
      cz + Math.sin(a) * radiusZ * r
    );
    rock.rotation.set(i * 0.7, i * 1.2, i * 0.5);
    rock.castShadow = true;
    rock.receiveShadow = true;
    g.add(rock);
  }
}

/**
 * Extended Long Straight L-Shaped Port de Mostaganem at the end of Salamandre:
 * - 122m-long shore quay wall hugging the Salamandre seawall (z = -62 .. +60)
 * - Two inner mooring finger piers inside the calm harbor basin
 * - Southern armored jetty angled straight out from shore (+Z end) topped with GREEN lighthouse
 * - Long straight 90° L-shaped outer breakwater mole:
 *   • Perpendicular northern leg running straight seaward (x = -21 -> -92 at z = -60)
 *   • Crisp 90° L-elbow at (-92, -60)
 *   • Very long straight outer arm running 94m parallel to the coast (x = -92, z = -60 -> +34)
 *   • Locked continuously on all outer faces & harbor mouth heads with quarry boulders + RED lighthouse
 * - Fleet of Algerian Chalutiers, Botiyat Algériennes & patrol vessel moored inside
 */
export function createSalamandrePort(): THREE.Group {
  ensurePortFlagMat();
  if (portProto) return portProto.clone(true);

  const g = new THREE.Group();

  // 1. Long Concrete Shorefront Port Quay Wall & Harbor Apron (124m long along coastline)
  const mainQuay = new THREE.Mesh(new THREE.BoxGeometry(11.6, 3.6, 124.0), quayConcreteMat);
  mainQuay.position.set(-24.8, -0.45, -1.0);
  mainQuay.receiveShadow = true;
  mainQuay.castShadow = true;
  g.add(mainQuay);

  const quayPaving = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.1, 122.4), quayApronDarkMat);
  quayPaving.position.set(-24.9, 1.38, -1.0);
  quayPaving.receiveShadow = true;
  g.add(quayPaving);

  // Two inner mooring finger piers (appontements) inside the calm L-harbor basin
  [
    { x: -43.5, z: -20.0, len: 29.0, w: 3.8 },
    { x: -42.5, z: 16.0, len: 27.0, w: 3.6 },
  ].forEach((p) => {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(p.len, 2.5, p.w), quayConcreteMat);
    pier.position.set(p.x, -0.42, p.z);
    pier.receiveShadow = true;
    pier.castShadow = true;
    g.add(pier);
  });

  // Fisherman quay props: nets, fish crates & market sun umbrellas along the 124m dock
  [-44.0, -28.0, -10.0, 8.0, 26.0, 42.0].forEach((qz, idx) => {
    const netHeap = new THREE.Mesh(new THREE.IcosahedronGeometry(1.15, 0), netAmberMat);
    netHeap.scale.set(1.25, 0.62, 1.35);
    netHeap.position.set(-27.8, 1.66, qz);
    g.add(netHeap);

    const crateStack = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.78, 1.45), crateOrangeMat);
    crateStack.position.set(-25.8, 1.78, qz + 2.4);
    g.add(crateStack);

    if (idx % 2 === 1) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.3, 6), hullWhiteMat);
      pole.position.set(-26.8, 2.5, qz - 1.8);
      const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.5, 0.56, 8), lighthouseWhiteMat);
      canopy.position.set(-26.8, 3.55, qz - 1.8);
      g.add(pole, canopy);
    }
  });

  // 2. Southern Entrance Jetty (+Z entry side: straight arm from (-21, +56) to head (-76, +44))
  const sStart = new THREE.Vector3(-21.0, 0, 56.0);
  const sEnd = new THREE.Vector3(-76.0, 0, 44.0);
  const sDir = new THREE.Vector3().subVectors(sEnd, sStart);
  const sLen = sDir.length() + 2.4;
  const sYaw = Math.atan2(sDir.x, sDir.z);
  const sMidX = (sStart.x + sEnd.x) * 0.5;
  const sMidZ = (sStart.z + sEnd.z) * 0.5;

  const southJetty = new THREE.Mesh(new THREE.BoxGeometry(6.4, 3.4, sLen), quayConcreteMat);
  southJetty.position.set(sMidX, -0.35, sMidZ);
  southJetty.rotation.y = sYaw;
  southJetty.receiveShadow = true;
  southJetty.castShadow = true;
  g.add(southJetty);

  const southParapet = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.35, sLen), seawallCapMat);
  southParapet.position.set(
    sMidX + Math.cos(sYaw) * 2.1,
    1.72,
    sMidZ - Math.sin(sYaw) * 2.1
  );
  southParapet.rotation.y = sYaw;
  g.add(southParapet);

  // Heavy quarry rock armor locking the outer (+Z) flank & head of the Southern Jetty
  addBoulderRow(g, -23.0, 60.4, -77.5, 48.2, 22, 1.35, 0.32, 1.08);
  addBoulderCluster(g, -78.5, 43.8, 12, 4.8, 4.8, 0.42, 1.15);

  const greenLighthouse = buildPortLighthouse('green', false);
  greenLighthouse.position.set(-75.2, 1.32, 43.8);
  g.add(greenLighthouse);

  // 3. Long Straight "L"-Shaped Outer Breakwater Mole (NO circle — crisp perpendicular + parallel L!)
  // Leg A (Short Northern Wing of the L): straight seaward (-X) from (-21, -60) to 90° L-elbow (-92, -60)
  const legALen = 74.0;
  const legA = new THREE.Mesh(new THREE.BoxGeometry(legALen, 3.6, 7.6), quayConcreteMat);
  legA.position.set(-56.5, -0.28, -60.0);
  legA.receiveShadow = true;
  legA.castShadow = true;
  g.add(legA);

  const legAParapet = new THREE.Mesh(new THREE.BoxGeometry(legALen + 1.5, 1.75, 1.35), seawallCapMat);
  legAParapet.position.set(-56.8, 2.05, -62.9);
  legAParapet.castShadow = true;
  g.add(legAParapet);

  // Quarry rocks locking outer (-Z) spine of Leg A
  addBoulderRow(g, -22.0, -64.8, -94.0, -64.8, 26, 1.4, 0.45, 1.16);

  // Sharp 90° Concrete L-Corner Bastion at (-92, -60)
  const cornerBastion = new THREE.Mesh(new THREE.BoxGeometry(9.6, 3.8, 9.6), quayConcreteMat);
  cornerBastion.position.set(-92.0, -0.25, -60.0);
  cornerBastion.receiveShadow = true;
  cornerBastion.castShadow = true;
  g.add(cornerBastion);
  addBoulderCluster(g, -96.5, -64.2, 12, 5.2, 5.2, 0.55, 1.24);

  // Leg B (Long Straight Outer Arm of the L): 94m straight along coast at x = -92, z = -60 -> +32
  const legBLen = 94.0;
  const legBCenterZ = -14.0;
  const legB = new THREE.Mesh(new THREE.BoxGeometry(7.6, 3.6, legBLen), quayConcreteMat);
  legB.position.set(-92.0, -0.28, legBCenterZ);
  legB.receiveShadow = true;
  legB.castShadow = true;
  g.add(legB);

  const legBParapet = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.75, legBLen + 1.2), seawallCapMat);
  legBParapet.position.set(-94.9, 2.05, legBCenterZ);
  legBParapet.castShadow = true;
  g.add(legBParapet);

  // Massive continuous outer rock-armor dike locking the entire 94m seaward face (-X) & harbor mouth nose!
  addBoulderRow(g, -97.0, -60.0, -97.0, 34.0, 34, 1.5, 0.48, 1.18);
  addBoulderCluster(g, -93.0, 33.8, 14, 5.4, 5.6, 0.55, 1.22);

  // Red Entrance Lighthouse at the tip of the Long L-Arm (-91.8, +32.0) guarding harbor mouth
  const redLighthouse = buildPortLighthouse('red', true);
  redLighthouse.position.set(-91.8, 1.48, 31.8);
  g.add(redLighthouse);

  // 4. Expanded Fleet of Authentic Algerian Chalutiers (Trawlers) moored inside the long L-basin
  const chalutierSpecs: [number, number, number, 'blue' | 'navy' | 'green', number][] = [
    [-35.0, -42.0, Math.PI * 0.48, 'blue', 1.0],
    [-35.2, -37.2, Math.PI * 0.51, 'green', 0.98],
    [-35.4, -32.4, Math.PI * 0.49, 'blue', 1.02],
    [-35.2, -13.5, 0.04, 'blue', 0.98],
    [-40.5, -13.2, -0.04, 'navy', 1.0],
    [-46.2, -13.6, 0.05, 'blue', 0.96],
    [-51.8, -13.2, -0.02, 'green', 1.02],
    [-35.5, -26.5, Math.PI * 0.98, 'navy', 0.96],
    [-41.2, -26.8, Math.PI * 1.03, 'blue', 1.0],
    [-58.0, -45.5, 0.35, 'blue', 0.96],
  ];
  chalutierSpecs.forEach(([bx, bz, rotY, col, sc]) => {
    const chal = buildAlgerianChalutier(col, sc);
    chal.position.set(bx, -0.05, bz);
    chal.rotation.y = rotY;
    g.add(chal);
  });

  // 5. Real Botiyat Algériennes (Wooden Fishing Boats) lining both sides of the South Finger Pier & basin
  const botiyaSpecs: [number, number, number, 'blue' | 'sky' | 'red' | 'green', number][] = [
    [-33.8, 12.2, Math.PI * 0.03, 'blue', 1.0],
    [-37.5, 12.4, -Math.PI * 0.04, 'sky', 0.95],
    [-41.2, 12.1, Math.PI * 0.02, 'blue', 1.04],
    [-45.0, 12.3, -Math.PI * 0.03, 'red', 0.92],
    [-48.6, 12.5, Math.PI * 0.05, 'green', 0.98],
    [-52.2, 12.2, -Math.PI * 0.02, 'sky', 0.96],
    [-34.6, 19.6, Math.PI * 0.96, 'sky', 1.0],
    [-38.6, 19.8, Math.PI * 1.02, 'blue', 0.96],
    [-42.8, 19.6, Math.PI * 0.98, 'green', 1.02],
    [-47.0, 19.8, Math.PI * 1.04, 'red', 0.94],
    [-51.2, 19.6, Math.PI * 0.97, 'blue', 0.98],
    [-34.5, 34.0, Math.PI * 0.45, 'sky', 0.95],
    [-39.2, 36.5, Math.PI * 0.52, 'blue', 1.0],
    [-44.5, 38.2, Math.PI * 0.48, 'green', 0.96],
  ];
  botiyaSpecs.forEach(([bx, bz, rotY, trim, sc]) => {
    const bot = buildAlgerianBotiya(trim, sc);
    bot.position.set(bx, -0.04, bz);
    bot.rotation.y = rotY;
    g.add(bot);
  });

  // 6. Larger harbor service / patrol ship docked neatly along the long inner face of the L-breakwater
  const bigShip = buildHarborServiceShip();
  bigShip.position.set(-83.8, -0.1, -24.0);
  bigShip.rotation.y = 0.02;
  g.add(bigShip);

  portProto = bakeAndMergeGroup(g);
  return portProto.clone(true);
}

export function disposeSalamandrePortCache() {
  if (portProto) {
    portProto.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).geometry.dispose();
      }
    });
    portProto = null;
  }
  if (mastFlagMat) {
    mastFlagMat.dispose();
    mastFlagMat = null;
  }
}
