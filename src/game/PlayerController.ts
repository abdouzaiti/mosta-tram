import * as THREE from 'three';
import {
  AbdouRigInstance,
  createAbdouRig,
  isAbdouReady,
  onAbdouModelReady,
  preloadAbdouModel,
} from '../world/AbdouModel';
import { audioManager } from './AudioManager';
import {
  BoardConfig,
  CHARACTERS,
  CharacterConfig,
  HOVERBOARDS,
  LANE_POSITIONS,
} from './GameState';
import { textureLibrary } from '../world/ProceduralTextures';
import { TrackPose, terrainHeightAt, trackPoseAt } from '../world/MostaWorld';

export class PlayerController {
  public readonly root = new THREE.Group();
  private readonly bodyRig = new THREE.Group();
  private readonly torsoGroup = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly armL = new THREE.Group();
  private readonly armR = new THREE.Group();
  private readonly legL = new THREE.Group();
  private readonly legR = new THREE.Group();
  private abdouRig: AbdouRigInstance | null = null;

  private readonly hoverboardGroup = new THREE.Group();
  private roulmaWheels: THREE.Object3D[] = [];
  private roulmaFrontSteering: THREE.Group | null = null;
  private readonly shieldMesh: THREE.Mesh;
  private readonly magnetRing: THREE.Mesh;
  private readonly shadowMesh: THREE.Mesh;

  // Physics & lane state
  public currentLane = 1; // 0 = Left, 1 = Center, 2 = Right
  public posX = 0;
  public posY = 0; // Height above terrainHeightAt(z) (or tram roof)
  public posZ = 0;
  private velY = 0;
  public isGrounded = true;
  public isSliding = false;
  private slideTimer = 0;
  private jumpBufferTimer = 0;
  private slideBufferTimer = 0;
  private stumbleTimer = 0;
  private runCycle = 0;
  private lastFootstepHalf = 0;

  public get verticalVelocity(): number {
    return this.velY;
  }

  public groundOffsetOverride = 0; // >0 when surfing on a parked tram roof
  public hasShield = false;
  public hasMagnet = false;
  public hasHoverboard = false;
  public hasBoost = false;

  private charConfig: CharacterConfig = CHARACTERS[0];
  private boardConfig: BoardConfig = HOVERBOARDS[0];

  constructor() {
    // Soft radial contact shadow directly beneath runner
    const shadowGeo = new THREE.PlaneGeometry(1.45, 1.45);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: textureLibrary.getContactShadowTexture(),
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    this.shadowMesh.position.y = 0.025;
    this.shadowMesh.renderOrder = 3;
    this.root.add(this.shadowMesh);

    // Protective energy shield sphere
    const shieldGeo = new THREE.SphereGeometry(1.35, 18, 14);
    const shieldMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.7,
      transparent: true,
      opacity: 0.28,
      roughness: 0.1,
      depthWrite: false,
    });
    this.shieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
    this.shieldMesh.position.y = 1.05;
    this.shieldMesh.visible = false;
    this.root.add(this.shieldMesh);

    // Magnet pulse ring
    const magGeo = new THREE.TorusGeometry(0.95, 0.055, 8, 24);
    magGeo.rotateX(Math.PI / 2);
    const magMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 1.2,
    });
    this.magnetRing = new THREE.Mesh(magGeo, magMat);
    this.magnetRing.position.y = 0.95;
    this.magnetRing.visible = false;
    this.root.add(this.magnetRing);

    this.root.add(this.bodyRig);
    this.root.add(this.hoverboardGroup);

    this.buildCharacterMesh();
    this.buildHoverboardMesh();

    if (!isAbdouReady()) {
      preloadAbdouModel();
      onAbdouModelReady(() => {
        if (this.charConfig.id === 'abdou') {
          this.buildCharacterMesh();
        }
      });
    }
  }

  public setAppearance(characterId: string, boardId: string) {
    const c = CHARACTERS.find((item) => item.id === characterId) || CHARACTERS[0];
    const b = HOVERBOARDS.find((item) => item.id === boardId) || HOVERBOARDS[0];
    if (c.id !== this.charConfig.id) {
      this.charConfig = c;
      this.buildCharacterMesh();
    }
    if (b.id !== this.boardConfig.id) {
      this.boardConfig = b;
      this.buildHoverboardMesh();
    }
  }

  private clearGroup(g: THREE.Group, disposeResources = false) {
    if (disposeResources) {
      const disposedGeos = new Set<THREE.BufferGeometry>();
      const disposedMats = new Set<THREE.Material>();
      g.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh && !(obj as THREE.SkinnedMesh).isSkinnedMesh) {
          const mesh = obj as THREE.Mesh;
          if (mesh.geometry && !disposedGeos.has(mesh.geometry)) {
            disposedGeos.add(mesh.geometry);
            mesh.geometry.dispose();
          }
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const m of mats) {
            if (m && !disposedMats.has(m)) {
              disposedMats.add(m);
              m.dispose();
            }
          }
        }
      });
    }
    while (g.children.length > 0) {
      const child = g.children[0];
      g.remove(child);
    }
  }

  private buildCharacterMesh() {
    this.clearGroup(this.bodyRig, !this.abdouRig);
    this.clearGroup(this.torsoGroup);
    this.clearGroup(this.headGroup);
    this.clearGroup(this.armL);
    this.clearGroup(this.armR);
    this.clearGroup(this.legL);
    this.clearGroup(this.legR);
    this.abdouRig = null;

    if (this.charConfig.id === 'abdou') {
      const rig = createAbdouRig();
      if (rig) {
        this.abdouRig = rig;
        this.bodyRig.add(rig.root);
        return;
      }
    }

    const c = this.charConfig;
    const jacketMat = new THREE.MeshStandardMaterial({ color: c.jacketColor, roughness: 0.76 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: c.shirtColor, roughness: 0.82 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: c.pantsColor, roughness: 0.84 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: c.shoeColor, roughness: 0.42 });
    const skinMat = new THREE.MeshStandardMaterial({ color: c.skinColor, roughness: 0.58 });
    const hairMat = new THREE.MeshStandardMaterial({ color: c.hairColor, roughness: 0.78 });
    const accentMat = new THREE.MeshStandardMaterial({ color: c.accentColor, roughness: 0.45 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35 });
    const lensMat = new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      roughness: 0.05,
      metalness: 0.8,
      clearcoat: 1.0,
    });

    // Sculpted athletic chest & waist taper
    const torso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.19, 0.58, 14),
      jacketMat
    );
    torso.scale.set(1.18, 1, 0.76);
    torso.position.y = 0.38;
    torso.castShadow = true;
    this.torsoGroup.add(torso);

    // Rounded shoulders & pelvis
    const shoulders = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.32, 6, 12), jacketMat);
    shoulders.rotation.z = Math.PI / 2;
    shoulders.position.y = 0.62;
    shoulders.castShadow = true;
    this.torsoGroup.add(shoulders);

    const hips = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), pantsMat);
    hips.scale.set(1.1, 0.65, 0.75);
    hips.position.y = 0.08;
    this.torsoGroup.add(hips);

    // Front T-shirt collar / chest panel & zipper accent
    const tee = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.48, 10), shirtMat);
    tee.position.set(0, 0.38, -0.09);
    this.torsoGroup.add(tee);

    // Draped hood collar at back of neck
    const hoodBack = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.075, 8, 16), accentMat);
    hoodBack.rotation.x = Math.PI / 2 + 0.35;
    hoodBack.position.set(0, 0.67, 0.04);
    this.torsoGroup.add(hoodBack);

    // Sleek streetwear sling backpack
    const pack = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.24, 6, 10), pantsMat);
    pack.scale.set(1.15, 1, 0.65);
    pack.position.set(0, 0.4, 0.19);
    pack.castShadow = true;
    this.torsoGroup.add(pack);

    // Neck & realistic sculpted head
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.14, 10), skinMat);
    neck.position.y = 0.04;
    this.headGroup.add(neck);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.185, 16, 14), skinMat);
    head.scale.set(0.92, 1.08, 0.98);
    head.position.y = 0.23;
    head.castShadow = true;
    this.headGroup.add(head);

    // Glossy wrap-around sport sunglasses facing -Z (forward)
    const shades = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.075, 14, 1, false, Math.PI * 0.68, Math.PI * 0.64), lensMat);
    shades.position.set(0, 0.245, -0.02);
    this.headGroup.add(shades);

    // Detailed hat / hair styles
    if (c.hatStyle === 'cap') {
      const crown = new THREE.Mesh(
        new THREE.SphereGeometry(0.192, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
        accentMat
      );
      crown.position.set(0, 0.25, 0.01);
      const brim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.19, 0.028, 14, 1, false, Math.PI * 0.62, Math.PI * 0.76),
        whiteMat
      );
      brim.position.set(0, 0.28, -0.14);
      brim.rotation.x = 0.12;
      this.headGroup.add(crown, brim);
    } else if (c.hatStyle === 'beanie') {
      const beanie = new THREE.Mesh(
        new THREE.SphereGeometry(0.198, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
        accentMat
      );
      beanie.position.set(0, 0.26, 0.01);
      this.headGroup.add(beanie);
    } else if (c.hatStyle === 'visor') {
      const hair = new THREE.Mesh(
        new THREE.SphereGeometry(0.195, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6),
        hairMat
      );
      hair.position.set(0, 0.25, 0.02);
      const visor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.19, 0.03, 14, 1, false, Math.PI * 0.62, Math.PI * 0.76),
        accentMat
      );
      visor.position.set(0, 0.28, -0.14);
      this.headGroup.add(hair, visor);
    } else {
      const hair = new THREE.Mesh(
        new THREE.SphereGeometry(0.195, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
        hairMat
      );
      hair.position.set(0, 0.25, 0.02);
      const ponytail = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.24, 6, 10), hairMat);
      ponytail.position.set(0, 0.17, 0.22);
      ponytail.rotation.x = 0.35;
      this.headGroup.add(hair, ponytail);
    }

    this.headGroup.position.set(0, 0.71, 0);
    this.torsoGroup.add(this.headGroup);
    this.torsoGroup.position.set(0, 0.78, 0);
    this.bodyRig.add(this.torsoGroup);

    // Smooth articulated arms
    const buildArm = (group: THREE.Group, side: number) => {
      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.24, 6, 10), jacketMat);
      upper.position.y = -0.14;
      upper.castShadow = true;
      const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.2, 6, 10), jacketMat);
      forearm.position.set(0, -0.36, -0.04);
      forearm.rotation.x = -0.25;
      forearm.castShadow = true;
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), skinMat);
      hand.position.set(0, -0.49, -0.07);
      group.add(upper, forearm, hand);
      group.position.set(side * 0.32, 1.38, 0);
    };
    buildArm(this.armL, -1);
    buildArm(this.armR, 1);
    this.bodyRig.add(this.armL, this.armR);

    // Smooth articulated legs & sculpted sneakers
    const buildLeg = (group: THREE.Group, side: number) => {
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.28, 6, 10), pantsMat);
      thigh.position.y = -0.2;
      thigh.castShadow = true;
      const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.26, 6, 10), pantsMat);
      shin.position.y = -0.48;
      shin.castShadow = true;

      const shoeBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.18, 6, 10), shoeMat);
      shoeBody.rotation.x = Math.PI / 2;
      shoeBody.position.set(0, -0.66, -0.06);
      shoeBody.castShadow = true;

      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.055, 0.34), whiteMat);
      sole.position.set(0, -0.73, -0.06);
      group.add(thigh, shin, shoeBody, sole);
      group.position.set(side * 0.135, 0.78, 0);
    };
    buildLeg(this.legL, -1);
    buildLeg(this.legR, 1);
    this.bodyRig.add(this.legL, this.legR);
  }

  private buildHoverboardMesh() {
    this.clearGroup(this.hoverboardGroup, true);
    this.roulmaWheels = [];
    this.roulmaFrontSteering = null;
    const b = this.boardConfig;

    if (b.style === 'roulma') {
      const woodMat = new THREE.MeshStandardMaterial({
        map: textureLibrary.getWoodPlankTexture(),
        roughness: 0.78,
        metalness: 0.03,
      });
      const darkBaseMat = new THREE.MeshStandardMaterial({
        color: 0x261d17,
        roughness: 0.88,
      });
      const steelOuterMat = new THREE.MeshStandardMaterial({
        color: 0xd0d7de,
        metalness: 0.92,
        roughness: 0.16,
        envMapIntensity: 1.7,
      });
      const bearingSealMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        metalness: 0.55,
        roughness: 0.38,
      });
      const boltMat = new THREE.MeshStandardMaterial({
        color: 0xbac4cf,
        metalness: 0.88,
        roughness: 0.22,
        envMapIntensity: 1.5,
      });

      const makeBallBearingWheel = () => {
        const w = new THREE.Group();
        const outerRing = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.11, 0.068, 18),
          steelOuterMat
        );
        outerRing.rotation.z = Math.PI / 2;
        outerRing.castShadow = true;

        const sealRing = new THREE.Mesh(
          new THREE.CylinderGeometry(0.082, 0.082, 0.072, 14),
          bearingSealMat
        );
        sealRing.rotation.z = Math.PI / 2;

        const innerCollar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.044, 0.044, 0.078, 12),
          boltMat
        );
        innerCollar.rotation.z = Math.PI / 2;

        // Visible rolling spoke markers on seal so high-speed spin reads cleanly
        const pin = new THREE.Mesh(
          new THREE.BoxGeometry(0.076, 0.11, 0.018),
          boltMat
        );

        w.add(outerRing, sealRing, innerCollar, pin);
        this.roulmaWheels.push(w);
        return w;
      };

      // Main standing wooden deck + dark underside runner strip
      const deck = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.068, 1.08), woodMat);
      deck.position.set(0, 0.215, 0.34);
      deck.castShadow = true;
      deck.receiveShadow = true;

      const underTrim = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.036, 1.04), darkBaseMat);
      underTrim.position.set(0, 0.165, 0.34);
      underTrim.castShadow = true;

      // Rear wooden axle + two outer steel ball-bearing wheels
      const rearAxle = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.06, 0.085), woodMat);
      rearAxle.position.set(0, 0.11, 0.70);
      rearAxle.castShadow = true;

      const wheelRL = makeBallBearingWheel();
      wheelRL.position.set(-0.36, 0.11, 0.70);
      const wheelRR = makeBallBearingWheel();
      wheelRR.position.set(0.36, 0.11, 0.70);

      // Front steering assembly pivoted at the kingpin bolt
      const frontSteering = new THREE.Group();
      frontSteering.position.set(0, 0, -0.26);

      const neckPlank = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.056, 0.62), woodMat);
      neckPlank.position.set(0, 0.135, -0.25);
      neckPlank.castShadow = true;
      neckPlank.receiveShadow = true;

      // Galvanized steel washer & hex kingpin bolt head on steering neck
      const washer = new THREE.Mesh(
        new THREE.CylinderGeometry(0.082, 0.092, 0.012, 16),
        boltMat
      );
      washer.position.set(0, 0.169, -0.22);

      const hexBolt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.032, 0.024, 6),
        steelOuterMat
      );
      hexBolt.position.set(0, 0.184, -0.22);

      // Front footrest crossbar + two fork blocks + single center ball bearing
      const frontBar = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.05, 0.17), woodMat);
      frontBar.position.set(0, 0.195, -0.52);
      frontBar.castShadow = true;
      frontBar.receiveShadow = true;

      [-0.082, 0.082].forEach((fx) => {
        const forkBlock = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.11, 0.13), woodMat);
        forkBlock.position.set(fx, 0.12, -0.52);
        forkBlock.castShadow = true;
        frontSteering.add(forkBlock);
      });

      const frontWheel = makeBallBearingWheel();
      frontWheel.position.set(0, 0.11, -0.52);

      frontSteering.add(neckPlank, washer, hexBolt, frontBar, frontWheel);
      this.roulmaFrontSteering = frontSteering;

      this.hoverboardGroup.add(deck, underTrim, rearAxle, wheelRL, wheelRR, frontSteering);
      this.hoverboardGroup.visible = false;
      return;
    }

    if (b.style === 'zarbia_bayda' || b.style === 'zarbia_hamra') {
      const variant = b.style === 'zarbia_bayda' ? 'bayda' : 'hamra';
      const zarbiaPbr = textureLibrary.getZarbiaPBR(variant);

      const carpetGeo = new THREE.BoxGeometry(0.78, 0.048, 2.02, 6, 1, 14);
      const pos = carpetGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vy = pos.getY(i);
        const vz = pos.getZ(i);
        const tipCurl = Math.pow(Math.abs(vz) / 1.01, 2.4) * 0.085;
        const edgeWave = Math.sin(vz * 4.2) * 0.014 * (Math.abs(vx) / 0.39);
        pos.setY(i, vy + tipCurl + edgeWave);
      }
      pos.needsUpdate = true;
      carpetGeo.computeVertexNormals();

      const carpetMat = new THREE.MeshStandardMaterial({
        map: zarbiaPbr.map,
        normalMap: zarbiaPbr.normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughness: 0.9,
        metalness: 0.02,
      });

      const carpetDeck = new THREE.Mesh(carpetGeo, carpetMat);
      carpetDeck.position.y = 0.25;
      carpetDeck.castShadow = true;
      carpetDeck.receiveShadow = true;
      this.hoverboardGroup.add(carpetDeck);

      // Woven cream-white fringed tassels on front and back carpet edges
      const fringeMat = new THREE.MeshStandardMaterial({
        color: 0xf5f0e6,
        roughness: 0.92,
      });
      const fringeGeo = new THREE.CylinderGeometry(0.011, 0.009, 0.14, 5);
      fringeGeo.rotateX(Math.PI / 2);

      const strandCount = 11;
      for (let s = 0; s < strandCount; s++) {
        const fx = -0.34 + (s / (strandCount - 1)) * 0.68;
        const lenScale = 0.88 + ((s * 37) % 10) * 0.025;

        const frontTassel = new THREE.Mesh(fringeGeo, fringeMat);
        frontTassel.scale.set(1, 1, lenScale);
        frontTassel.position.set(fx, 0.315, -1.07);
        frontTassel.rotation.x = 0.24;

        const rearTassel = new THREE.Mesh(fringeGeo, fringeMat);
        rearTassel.scale.set(1, 1, lenScale);
        rearTassel.position.set(fx, 0.315, 1.07);
        rearTassel.rotation.x = -0.24;

        this.hoverboardGroup.add(frontTassel, rearTassel);
      }

      // Subtle warm magic-carpet levitation aura underneath
      const auraMat = new THREE.MeshStandardMaterial({
        color: b.glowColor,
        emissive: b.glowColor,
        emissiveIntensity: 1.5,
        transparent: true,
        opacity: 0.58,
      });
      const auraBar = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.024, 1.52), auraMat);
      auraBar.position.set(0, 0.215, 0);
      this.hoverboardGroup.add(auraBar);

      this.hoverboardGroup.visible = false;
      return;
    }

    const deckMat = new THREE.MeshStandardMaterial({
      color: b.primaryColor,
      roughness: 0.25,
      metalness: 0.35,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: b.trimColor,
      roughness: 0.3,
    });
    const glowMat = new THREE.MeshStandardMaterial({
      color: b.glowColor,
      emissive: b.glowColor,
      emissiveIntensity: 1.8,
    });

    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 1.85), deckMat);
    deck.position.y = 0.24;
    deck.castShadow = true;

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.11, 1.65), trimMat);
    stripe.position.y = 0.245;

    const thruster = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.35), glowMat);
    thruster.position.set(0, 0.21, 0.85);

    this.hoverboardGroup.add(deck, stripe, thruster);
    this.hoverboardGroup.visible = false;
  }

  public reset(z = 0) {
    this.currentLane = 1;
    this.posX = LANE_POSITIONS[1];
    this.posY = 0;
    this.posZ = z;
    this.velY = 0;
    this.isGrounded = true;
    this.isSliding = false;
    this.slideTimer = 0;
    this.jumpBufferTimer = 0;
    this.slideBufferTimer = 0;
    this.stumbleTimer = 0;
    this.runCycle = 0;
    this.lastFootstepHalf = 0;
    this.groundOffsetOverride = 0;
    this.hasShield = false;
    this.hasMagnet = false;
    this.hasHoverboard = false;
    this.hasBoost = false;
    this.bodyRig.rotation.set(0, 0, 0);
    this.bodyRig.scale.set(1, 1, 1);
    this.bodyRig.position.set(0, 0, 0);
    if (this.abdouRig) {
      const b = this.abdouRig.bones;
      b.hips.position.y = this.abdouRig.baseHipsY;
      b.hips.rotation.set(0, 0, 0);
      b.spine.rotation.set(0, 0, 0);
      b.chest.rotation.set(0, 0, 0);
      b.head.rotation.set(0, 0, 0);
      b.upperArmL.rotation.set(0, 0, 0);
      b.foreArmL.rotation.set(0, 0, 0);
      b.upperArmR.rotation.set(0, 0, 0);
      b.foreArmR.rotation.set(0, 0, 0);
      b.thighL.rotation.set(0, 0, 0);
      b.shinL.rotation.set(0, 0, 0);
      b.thighR.rotation.set(0, 0, 0);
      b.shinR.rotation.set(0, 0, 0);
    }
    this.syncTransform();
  }

  public moveLeft(): boolean {
    if (this.currentLane <= 0) return false;
    this.currentLane--;
    audioManager.playLaneSwitch();
    return true;
  }

  public moveRight(): boolean {
    if (this.currentLane >= 2) return false;
    this.currentLane++;
    audioManager.playLaneSwitch();
    return true;
  }

  public jump(): boolean {
    if (!this.isGrounded) {
      // Buffer jump for 150ms so late/early taps right before landing trigger immediately
      this.jumpBufferTimer = 0.15;
      return false;
    }
    this.executeJump();
    return true;
  }

  private executeJump() {
    this.isGrounded = false;
    this.isSliding = false;
    this.slideTimer = 0;
    this.jumpBufferTimer = 0;
    this.slideBufferTimer = 0;
    this.velY = 14.2;
    audioManager.playJump();
  }

  public slide(): boolean {
    if (!this.isGrounded) {
      // Fast-fall slam into slide on landing
      this.velY = Math.min(this.velY, -24);
      this.isSliding = true;
      this.slideTimer = 0.65;
      this.jumpBufferTimer = 0;
      audioManager.playSlide();
      return true;
    }
    if (this.isSliding) {
      this.slideBufferTimer = 0.14;
      return false;
    }
    this.isSliding = true;
    this.slideTimer = 0.68;
    this.slideBufferTimer = 0;
    audioManager.playSlide();
    return true;
  }

  public triggerStumble() {
    this.stumbleTimer = 0.45;
  }

  public getHitbox(outMin: THREE.Vector3, outMax: THREE.Vector3) {
    const terrainY = terrainHeightAt(this.posZ);
    const worldY = terrainY + this.posY;
    const height = this.isSliding ? 0.85 : 1.72;
    const halfW = 0.34;
    const halfD = 0.34;

    outMin.set(this.posX - halfW, worldY + 0.05, this.posZ - halfD);
    outMax.set(this.posX + halfW, worldY + height, this.posZ + halfD);
  }

  public updateMenuIdle(dt: number, elapsed: number) {
    this.posX = THREE.MathUtils.damp(this.posX, LANE_POSITIONS[1], 10, dt);
    this.posY = 0;
    this.groundOffsetOverride = 0;

    if (this.abdouRig) {
      const b = this.abdouRig.bones;
      const damp = THREE.MathUtils.damp;
      const breath = Math.sin(elapsed * 2.4);
      b.hips.position.y = damp(b.hips.position.y, this.abdouRig.baseHipsY + breath * 0.015, 10, dt);
      b.hips.rotation.set(0, damp(b.hips.rotation.y, Math.sin(elapsed * 0.9) * 0.08, 6, dt), 0);
      b.spine.rotation.set(damp(b.spine.rotation.x, -0.03 + breath * 0.02, 8, dt), 0, 0);
      b.chest.rotation.set(damp(b.chest.rotation.x, breath * 0.025, 8, dt), 0, 0);
      b.head.rotation.set(
        damp(b.head.rotation.x, Math.sin(elapsed * 1.4) * 0.04, 6, dt),
        damp(b.head.rotation.y, Math.sin(elapsed * 0.75) * 0.16, 6, dt),
        0
      );
      b.upperArmL.rotation.set(damp(b.upperArmL.rotation.x, 0.08 + breath * 0.04, 8, dt), 0, damp(b.upperArmL.rotation.z, 0.05, 8, dt));
      b.foreArmL.rotation.set(damp(b.foreArmL.rotation.x, 0.28, 8, dt), 0, 0);
      b.upperArmR.rotation.set(damp(b.upperArmR.rotation.x, 0.08 - breath * 0.04, 8, dt), 0, damp(b.upperArmR.rotation.z, -0.05, 8, dt));
      b.foreArmR.rotation.set(damp(b.foreArmR.rotation.x, 0.28, 8, dt), 0, 0);
      b.thighL.rotation.set(damp(b.thighL.rotation.x, 0.04, 8, dt), 0, 0);
      b.shinL.rotation.set(damp(b.shinL.rotation.x, -0.05, 8, dt), 0, 0);
      b.thighR.rotation.set(damp(b.thighR.rotation.x, -0.04, 8, dt), 0, 0);
      b.shinR.rotation.set(damp(b.shinR.rotation.x, -0.05, 8, dt), 0, 0);
    } else {
      // Relaxed cool idle bounce for procedural runners
      this.armL.rotation.x = Math.sin(elapsed * 2.2) * 0.08;
      this.armR.rotation.x = -Math.sin(elapsed * 2.2) * 0.08;
      this.legL.rotation.x = 0;
      this.legR.rotation.x = 0;
      this.torsoGroup.position.y = 0.78 + Math.sin(elapsed * 3.0) * 0.025;
      this.torsoGroup.rotation.set(0, Math.sin(elapsed * 0.8) * 0.12, 0);
    }

    this.bodyRig.rotation.set(0, Math.PI, 0); // Face camera on menu
    this.bodyRig.scale.set(1, 1, 1);
    this.bodyRig.position.set(0, 0, 0);
    this.hoverboardGroup.visible = false;
    this.shieldMesh.visible = false;
    this.magnetRing.visible = false;
    this.syncTransform();
  }

  public update(dt: number, forwardSpeed: number, elapsed: number) {
    const targetX = LANE_POSITIONS[this.currentLane];
    const prevX = this.posX;
    this.posX = THREE.MathUtils.damp(this.posX, targetX, 16, dt);
    const lateralVel = (this.posX - prevX) / Math.max(dt, 0.001);

    // Vertical physics relative to world terrain + any walkable tram roof
    const groundLevel = this.groundOffsetOverride;
    if (!this.isGrounded || this.posY > groundLevel) {
      this.velY -= 36.5 * dt;
      this.posY += this.velY * dt;
      if (this.posY <= groundLevel && this.velY <= 0) {
        this.posY = groundLevel;
        this.velY = 0;
        this.isGrounded = true;
      }
    } else {
      this.posY = groundLevel;
    }

    // Consume buffered jump immediately upon landing
    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer -= dt;
      if (this.isGrounded) {
        this.executeJump();
      }
    }

    // Slide timer & buffered re-slide
    if (this.isSliding) {
      this.slideTimer -= dt;
      if (this.slideTimer <= 0) {
        this.isSliding = false;
        if (this.slideBufferTimer > 0 && this.isGrounded) {
          this.isSliding = true;
          this.slideTimer = 0.68;
          this.slideBufferTimer = 0;
          audioManager.playSlide();
        }
      }
    } else if (this.slideBufferTimer > 0) {
      this.slideBufferTimer -= dt;
    }

    if (this.stumbleTimer > 0) {
      this.stumbleTimer -= dt;
    }

    // Face forward (-Z) during active run
    this.bodyRig.rotation.y = THREE.MathUtils.damp(this.bodyRig.rotation.y, 0, 14, dt);

    // Hoverboard vs Running posture
    this.hoverboardGroup.visible = this.hasHoverboard;
    this.shieldMesh.visible = this.hasShield || this.hasBoost;
    this.magnetRing.visible = this.hasMagnet;

    if (this.shieldMesh.visible) {
      this.shieldMesh.rotation.y += dt * 1.8;
      const mat = this.shieldMesh.material as THREE.MeshStandardMaterial;
      mat.color.setHex(this.hasBoost ? 0x38bdf8 : 0x10b981);
      mat.emissive.setHex(this.hasBoost ? 0x0284c7 : 0x059669);
    }
    if (this.magnetRing.visible) {
      this.magnetRing.rotation.z = Math.sin(elapsed * 8) * 0.25;
      this.magnetRing.scale.setScalar(1 + Math.sin(elapsed * 10) * 0.08);
    }

    // Pose & limb animation
    if (this.abdouRig) {
      this.animateAbdouRig(dt, forwardSpeed, elapsed);
    } else if (this.isSliding && this.hasHoverboard) {
      // Ytkassal 3ala kerchah: stretched flat on belly over the planche / Zarbia / Roulma
      const isRoulma = this.boardConfig.style === 'roulma';
      const bob = isRoulma ? 0 : Math.sin(elapsed * 7) * 0.04;
      this.bodyRig.rotation.x = THREE.MathUtils.damp(this.bodyRig.rotation.x, -1.42, 18, dt);
      this.bodyRig.rotation.y = THREE.MathUtils.damp(this.bodyRig.rotation.y, 0, 18, dt);
      this.bodyRig.position.y = THREE.MathUtils.damp(
        this.bodyRig.position.y,
        (isRoulma ? 0.36 : 0.40) + bob,
        18,
        dt
      );
      this.bodyRig.position.z = THREE.MathUtils.damp(this.bodyRig.position.z, 0.78, 18, dt);
      this.armL.rotation.x = 2.65;
      this.armR.rotation.x = 2.65;
      this.legL.rotation.x = 0.06;
      this.legR.rotation.x = -0.06;
    } else if (this.isSliding) {
      this.bodyRig.rotation.x = THREE.MathUtils.damp(this.bodyRig.rotation.x, 1.05, 18, dt);
      this.bodyRig.position.y = THREE.MathUtils.damp(this.bodyRig.position.y, 0.34, 18, dt);
      this.bodyRig.position.z = THREE.MathUtils.damp(this.bodyRig.position.z, 0, 18, dt);
      this.armL.rotation.x = -0.6;
      this.armR.rotation.x = -0.6;
      this.legL.rotation.x = 0.2;
      this.legR.rotation.x = -0.15;
    } else if (this.hasHoverboard) {
      // Surfer / Roulma stance
      const isRoulma = this.boardConfig.style === 'roulma';
      const carveRoll = isRoulma ? 0 : Math.sin(elapsed * 2.6) * 0.075 - lateralVel * 0.03;
      this.bodyRig.rotation.x = THREE.MathUtils.damp(this.bodyRig.rotation.x, 0.08, 12, dt);
      this.bodyRig.rotation.z = THREE.MathUtils.damp(this.bodyRig.rotation.z, carveRoll, 14, dt);
      this.bodyRig.position.y = THREE.MathUtils.damp(
        this.bodyRig.position.y,
        isRoulma ? 0.24 : 0.28 + Math.sin(elapsed * 7) * 0.05,
        14,
        dt
      );
      this.bodyRig.position.z = THREE.MathUtils.damp(this.bodyRig.position.z, 0, 14, dt);
      this.bodyRig.rotation.y = isRoulma ? 0.22 : 0.55;
      this.armL.rotation.x = 0.35;
      this.armR.rotation.x = -0.35;
      this.legL.rotation.x = 0.15;
      this.legR.rotation.x = -0.15;
    } else if (!this.isGrounded) {
      // Jump pose
      this.bodyRig.rotation.x = THREE.MathUtils.damp(this.bodyRig.rotation.x, -0.15, 10, dt);
      this.bodyRig.position.y = THREE.MathUtils.damp(this.bodyRig.position.y, 0, 14, dt);
      this.bodyRig.position.z = THREE.MathUtils.damp(this.bodyRig.position.z, 0, 14, dt);
      this.armL.rotation.x = -1.2;
      this.armR.rotation.x = 0.8;
      this.legL.rotation.x = 0.65;
      this.legR.rotation.x = -0.45;
    } else {
      // Energetic sprint cycle synced to speed
      this.runCycle += dt * (forwardSpeed * 0.82);
      const swing = Math.sin(this.runCycle);
      this.bodyRig.rotation.x = THREE.MathUtils.damp(this.bodyRig.rotation.x, 0.14, 14, dt);
      this.bodyRig.position.y = THREE.MathUtils.damp(
        this.bodyRig.position.y,
        Math.abs(Math.cos(this.runCycle)) * 0.09,
        18,
        dt
      );
      this.bodyRig.position.z = THREE.MathUtils.damp(this.bodyRig.position.z, 0, 14, dt);

      this.legL.rotation.x = swing * 0.95;
      this.legR.rotation.x = -swing * 0.95;
      this.armL.rotation.x = -swing * 0.85;
      this.armR.rotation.x = swing * 0.85;

      const halfIdx = Math.floor(this.runCycle / Math.PI);
      if (halfIdx !== this.lastFootstepHalf) {
        this.lastFootstepHalf = halfIdx;
        audioManager.playFootstep();
      }
    }

    if (this.hasHoverboard) {
      if (this.boardConfig.style === 'roulma') {
        this.hoverboardGroup.position.y = this.isGrounded ? Math.sin(elapsed * 45) * 0.0025 : 0;
        this.hoverboardGroup.rotation.z = THREE.MathUtils.clamp(-lateralVel * 0.015, -0.14, 0.14);
        const spinDelta = (forwardSpeed / 0.11) * dt;
        for (const w of this.roulmaWheels) {
          w.rotation.x -= spinDelta;
        }
        if (this.roulmaFrontSteering) {
          this.roulmaFrontSteering.rotation.y = THREE.MathUtils.damp(
            this.roulmaFrontSteering.rotation.y,
            THREE.MathUtils.clamp(-lateralVel * 0.048, -0.42, 0.42),
            14,
            dt
          );
        }
      } else {
        this.hoverboardGroup.position.y = Math.sin(elapsed * 7) * 0.05;
        this.hoverboardGroup.rotation.z = THREE.MathUtils.clamp(-lateralVel * 0.04, -0.35, 0.35);
      }
    }

    // Expressive banking tilt when changing lanes
    const bank = THREE.MathUtils.clamp(-lateralVel * 0.032, -0.32, 0.32);
    this.bodyRig.rotation.z = THREE.MathUtils.damp(this.bodyRig.rotation.z, bank, 16, dt);

    // Stumble wobble
    if (this.stumbleTimer > 0) {
      this.bodyRig.rotation.z += Math.sin(elapsed * 45) * 0.16;
    }

    this.syncTransform();
  }

  /**
   * Full-body articulated 12-bone kinematics for Abdou (abdou.glb).
   * Facing -Z:
   * - Leg/arm +rotX swings forward (-Z); -rotX swings backward (+Z)
   * - Shin -rotX bends knee backward (+Z); Forearm +rotX bends elbow forward (-Z)
   * - Spine/chest -rotX leans torso forward (-Z)
   */
  private animateAbdouRig(dt: number, forwardSpeed: number, elapsed: number) {
    if (!this.abdouRig) return;
    const b = this.abdouRig.bones;
    const baseY = this.abdouRig.baseHipsY;
    const damp = THREE.MathUtils.damp;

    if (this.isSliding && this.hasHoverboard) {
      // Ytkassal 3ala kerchah: stretched flat face-down on belly across the planche / Zarbia / Roulma
      const isRoulma = this.boardConfig.style === 'roulma';
      const boardFloat = isRoulma ? 0 : Math.sin(elapsed * 7) * 0.04;
      this.bodyRig.rotation.x = damp(this.bodyRig.rotation.x, 0, 18, dt);
      this.bodyRig.rotation.y = damp(this.bodyRig.rotation.y, 0, 18, dt);
      this.bodyRig.position.y = damp(this.bodyRig.position.y, (isRoulma ? 0.23 : 0.27) + boardFloat, 18, dt);
      this.bodyRig.position.z = damp(this.bodyRig.position.z, 0, 18, dt);

      b.hips.position.y = damp(b.hips.position.y, 0.14, 20, dt);
      b.hips.rotation.x = damp(b.hips.rotation.x, -1.42, 18, dt); // Pitch forward onto belly (-Z head, -Y belly down)
      b.hips.rotation.y = damp(b.hips.rotation.y, 0, 18, dt);
      b.spine.rotation.x = damp(b.spine.rotation.x, 0.14, 18, dt);
      b.chest.rotation.set(damp(b.chest.rotation.x, 0.22, 18, dt), damp(b.chest.rotation.y, 0, 18, dt), 0);
      b.head.rotation.set(damp(b.head.rotation.x, 0.78, 18, dt), damp(b.head.rotation.y, 0, 18, dt), 0); // Chin up looking ahead

      // Legs stretched straight back behind the board
      b.thighL.rotation.x = damp(b.thighL.rotation.x, -0.06, 20, dt);
      b.shinL.rotation.x = damp(b.shinL.rotation.x, -0.22, 20, dt);
      b.thighR.rotation.x = damp(b.thighR.rotation.x, 0.04, 20, dt);
      b.shinR.rotation.x = damp(b.shinR.rotation.x, -0.18, 20, dt);

      // Arms reaching forward gripping the front of the board / Zarbia / Roulma bar
      b.upperArmL.rotation.set(damp(b.upperArmL.rotation.x, 2.35, 18, dt), 0, damp(b.upperArmL.rotation.z, 0.18, 18, dt));
      b.foreArmL.rotation.x = damp(b.foreArmL.rotation.x, 0.55, 18, dt);
      b.upperArmR.rotation.set(damp(b.upperArmR.rotation.x, 2.35, 18, dt), 0, damp(b.upperArmR.rotation.z, -0.18, 18, dt));
      b.foreArmR.rotation.x = damp(b.foreArmR.rotation.x, 0.55, 18, dt);
      return;
    }

    if (this.isSliding) {
      // Yahabt: low athletic parkour slide on foot
      this.bodyRig.rotation.x = damp(this.bodyRig.rotation.x, 0, 18, dt);
      this.bodyRig.position.y = damp(this.bodyRig.position.y, 0, 18, dt);
      this.bodyRig.position.z = damp(this.bodyRig.position.z, 0, 18, dt);

      b.hips.position.y = damp(b.hips.position.y, 0.34, 20, dt);
      b.hips.rotation.x = damp(b.hips.rotation.x, 0.88, 18, dt); // lean back into low slide
      b.hips.rotation.y = damp(b.hips.rotation.y, -0.38, 18, dt);
      b.spine.rotation.x = damp(b.spine.rotation.x, 0.22, 18, dt);
      b.chest.rotation.set(damp(b.chest.rotation.x, 0.15, 18, dt), damp(b.chest.rotation.y, 0.24, 18, dt), 0);
      b.head.rotation.set(damp(b.head.rotation.x, -0.68, 18, dt), damp(b.head.rotation.y, 0.15, 18, dt), 0);

      // Lead leg shoots forward low; trailing knee tucks behind
      b.thighL.rotation.x = damp(b.thighL.rotation.x, 0.58, 20, dt);
      b.shinL.rotation.x = damp(b.shinL.rotation.x, -0.14, 20, dt);
      b.thighR.rotation.x = damp(b.thighR.rotation.x, -0.18, 20, dt);
      b.shinR.rotation.x = damp(b.shinR.rotation.x, -1.35, 20, dt);

      // Balance arms
      b.upperArmL.rotation.set(damp(b.upperArmL.rotation.x, 0.65, 18, dt), 0, damp(b.upperArmL.rotation.z, 0.18, 18, dt));
      b.foreArmL.rotation.x = damp(b.foreArmL.rotation.x, 0.85, 18, dt);
      b.upperArmR.rotation.set(damp(b.upperArmR.rotation.x, -0.95, 18, dt), 0, damp(b.upperArmR.rotation.z, -0.38, 18, dt));
      b.foreArmR.rotation.x = damp(b.foreArmR.rotation.x, 0.35, 18, dt);
      return;
    }

    if (this.hasHoverboard) {
      // Surfer / Roulma scooter stance
      const isRoulma = this.boardConfig.style === 'roulma';
      const carveRoll = isRoulma ? 0 : Math.sin(elapsed * 2.6) * 0.085;
      this.bodyRig.rotation.x = damp(this.bodyRig.rotation.x, 0, 14, dt);
      this.bodyRig.rotation.z = damp(this.bodyRig.rotation.z, carveRoll, 14, dt);
      this.bodyRig.rotation.y = damp(this.bodyRig.rotation.y, isRoulma ? 0.22 : 0.55, 14, dt);
      this.bodyRig.position.y = damp(
        this.bodyRig.position.y,
        isRoulma ? 0.24 : 0.26 + Math.sin(elapsed * 7) * 0.04,
        14,
        dt
      );

      b.hips.position.y = damp(b.hips.position.y, baseY - 0.08, 14, dt);
      b.hips.rotation.set(0, damp(b.hips.rotation.y, 0, 14, dt), 0);
      b.spine.rotation.x = damp(b.spine.rotation.x, -0.18, 14, dt);
      b.chest.rotation.set(damp(b.chest.rotation.x, -0.08, 14, dt), damp(b.chest.rotation.y, -0.25, 14, dt), 0);
      b.head.rotation.set(damp(b.head.rotation.x, 0.16, 14, dt), damp(b.head.rotation.y, -0.28, 14, dt), 0);

      b.thighL.rotation.x = damp(b.thighL.rotation.x, 0.38, 14, dt);
      b.shinL.rotation.x = damp(b.shinL.rotation.x, -0.58, 14, dt);
      b.thighR.rotation.x = damp(b.thighR.rotation.x, 0.18, 14, dt);
      b.shinR.rotation.x = damp(b.shinR.rotation.x, -0.45, 14, dt);

      b.upperArmL.rotation.set(damp(b.upperArmL.rotation.x, 0.25, 14, dt), 0, damp(b.upperArmL.rotation.z, -0.48, 14, dt));
      b.foreArmL.rotation.x = damp(b.foreArmL.rotation.x, 0.55, 14, dt);
      b.upperArmR.rotation.set(damp(b.upperArmR.rotation.x, -0.22, 14, dt), 0, damp(b.upperArmR.rotation.z, 0.48, 14, dt));
      b.foreArmR.rotation.x = damp(b.foreArmR.rotation.x, 0.55, 14, dt);
      return;
    }

    if (!this.isGrounded) {
      // Dynamic takeoff-to-landing athletic jump pose driven by vertical velocity
      const riseT = THREE.MathUtils.clamp(this.velY / 12, -1, 1); // +1 takeoff, -1 descent
      this.bodyRig.rotation.x = damp(this.bodyRig.rotation.x, 0, 14, dt);
      this.bodyRig.position.y = damp(this.bodyRig.position.y, 0, 14, dt);

      b.hips.position.y = damp(b.hips.position.y, baseY - 0.04, 14, dt);
      b.hips.rotation.set(damp(b.hips.rotation.x, 0.06 - riseT * 0.08, 12, dt), damp(b.hips.rotation.y, -0.14, 12, dt), 0);
      b.spine.rotation.x = damp(b.spine.rotation.x, -0.14, 12, dt);
      b.chest.rotation.set(damp(b.chest.rotation.x, -0.06, 12, dt), damp(b.chest.rotation.y, 0.16, 12, dt), 0);
      b.head.rotation.set(damp(b.head.rotation.x, 0.15, 12, dt), damp(b.head.rotation.y, 0, 12, dt), 0);

      // Lead knee drives high on ascent, both legs open into landing prep on descent
      b.thighL.rotation.x = damp(b.thighL.rotation.x, riseT > 0 ? 1.02 : 0.58, 14, dt);
      b.shinL.rotation.x = damp(b.shinL.rotation.x, riseT > 0 ? -1.25 : -0.62, 14, dt);
      b.thighR.rotation.x = damp(b.thighR.rotation.x, riseT > 0 ? -0.42 : 0.28, 14, dt);
      b.shinR.rotation.x = damp(b.shinR.rotation.x, riseT > 0 ? -0.65 : -0.48, 14, dt);

      // Arms drive up on takeoff, balance out on descent
      b.upperArmL.rotation.set(
        damp(b.upperArmL.rotation.x, riseT > 0 ? -0.35 : 0.35, 14, dt),
        0,
        damp(b.upperArmL.rotation.z, -0.25, 14, dt)
      );
      b.foreArmL.rotation.x = damp(b.foreArmL.rotation.x, 1.05, 14, dt);
      b.upperArmR.rotation.set(
        damp(b.upperArmR.rotation.x, riseT > 0 ? 1.25 : 0.45, 14, dt),
        0,
        damp(b.upperArmR.rotation.z, 0.25, 14, dt)
      );
      b.foreArmR.rotation.x = damp(b.foreArmR.rotation.x, 0.85, 14, dt);
      return;
    }

    // Real full-body athletic sprint cycle
    this.runCycle += dt * (forwardSpeed * 0.84);
    const s = Math.sin(this.runCycle);
    const c = Math.cos(this.runCycle);

    this.bodyRig.rotation.x = damp(this.bodyRig.rotation.x, 0, 16, dt);
    this.bodyRig.position.y = damp(this.bodyRig.position.y, 0, 16, dt);

    // Vertical sprint stride bounce + pelvic rotation
    const strideBounce = Math.abs(c) * 0.085 - 0.03;
    b.hips.position.y = damp(b.hips.position.y, baseY + strideBounce, 22, dt);
    b.hips.rotation.x = damp(b.hips.rotation.x, 0.04, 16, dt);
    b.hips.rotation.y = damp(b.hips.rotation.y, -s * 0.16, 20, dt);

    // Forward sprint lean + thoracic counter-rotation + head stabilization
    b.spine.rotation.x = damp(b.spine.rotation.x, -0.15, 16, dt);
    b.chest.rotation.x = damp(b.chest.rotation.x, -0.08, 16, dt);
    b.chest.rotation.y = damp(b.chest.rotation.y, s * 0.2, 20, dt);
    b.head.rotation.x = damp(b.head.rotation.x, 0.2, 16, dt);
    b.head.rotation.y = damp(b.head.rotation.y, -s * 0.07, 16, dt);

    // High knee lift + natural back-kick knee bend during swing recovery
    const thighTargetL = s * 0.92 + 0.14;
    const thighTargetR = -s * 0.92 + 0.14;
    const kneeFlexL = -(0.22 + 0.88 * Math.max(0, -c) + 0.32 * Math.max(0, s));
    const kneeFlexR = -(0.22 + 0.88 * Math.max(0, c) + 0.32 * Math.max(0, -s));

    b.thighL.rotation.x = damp(b.thighL.rotation.x, thighTargetL, 24, dt);
    b.shinL.rotation.x = damp(b.shinL.rotation.x, kneeFlexL, 24, dt);
    b.thighR.rotation.x = damp(b.thighR.rotation.x, thighTargetR, 24, dt);
    b.shinR.rotation.x = damp(b.shinR.rotation.x, kneeFlexR, 24, dt);

    // Opposite athletic arm pump with bent elbows tucked slightly inward
    b.upperArmL.rotation.x = damp(b.upperArmL.rotation.x, -s * 0.82 - 0.05, 22, dt);
    b.upperArmL.rotation.z = damp(b.upperArmL.rotation.z, 0.1, 18, dt);
    b.foreArmL.rotation.x = damp(b.foreArmL.rotation.x, 1.08 - s * 0.26, 22, dt);

    b.upperArmR.rotation.x = damp(b.upperArmR.rotation.x, s * 0.82 - 0.05, 22, dt);
    b.upperArmR.rotation.z = damp(b.upperArmR.rotation.z, -0.1, 18, dt);
    b.foreArmR.rotation.x = damp(b.foreArmR.rotation.x, 1.08 + s * 0.26, 22, dt);

    // Footstep sound every half-stride
    const halfIdx = Math.floor(this.runCycle / Math.PI);
    if (halfIdx !== this.lastFootstepHalf) {
      this.lastFootstepHalf = halfIdx;
      audioManager.playFootstep();
    }
  }

  public syncToGround(roofHeight: number) {
    this.groundOffsetOverride = roofHeight;
    if (this.isGrounded && roofHeight > this.posY) {
      this.posY = roofHeight;
      this.syncTransform();
    }
  }

  private _poseScratch: TrackPose = { wx: 0, wy: 0, wz: 0, yaw: 0, macroYaw: 0 };

  private syncTransform() {
    const pose = trackPoseAt(this.posZ, this._poseScratch);
    this.root.position.set(
      pose.wx + this.posX * Math.cos(pose.yaw),
      pose.wy + this.posY,
      pose.wz - this.posX * Math.sin(pose.yaw)
    );
    this.root.rotation.y = pose.yaw;
    // Keep contact shadow glued to surface below player
    const shadowScale = THREE.MathUtils.clamp(1 - (this.posY - this.groundOffsetOverride) * 0.15, 0.45, 1);
    this.shadowMesh.scale.setScalar(shadowScale);
    (this.shadowMesh.material as THREE.MeshBasicMaterial).opacity = 0.72 * shadowScale;
    this.shadowMesh.position.y = -(this.posY - this.groundOffsetOverride) + 0.025;
  }

  public dispose() {
    this.clearGroup(this.bodyRig, !this.abdouRig);
    this.clearGroup(this.hoverboardGroup, true);
    this.shadowMesh.geometry.dispose();
    (this.shadowMesh.material as THREE.Material).dispose();
    this.shieldMesh.geometry.dispose();
    (this.shieldMesh.material as THREE.Material).dispose();
    this.magnetRing.geometry.dispose();
    (this.magnetRing.material as THREE.Material).dispose();
  }
}
