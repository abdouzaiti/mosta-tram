import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { useGameStore } from '../store/useGameStore';
import { MediterraneanOcean } from '../world/MediterraneanOcean';
import { getZoneAtDistance, roadCenterXAt, terrainHeightAt } from '../world/MostaWorld';
import { setTextureMaxAnisotropy, textureLibrary } from '../world/ProceduralTextures';
import { isAbdouReady, onAbdouModelReady } from '../world/AbdouModel';
import { createBlueTram, isTramReady, onTramModelReady } from '../world/TramModel';
import { SkyDome } from '../world/SkyDome';
import { audioManager } from './AudioManager';
import { CameraController, RUN_INTRO_DURATION, RUN_INTRO_HOLD_END } from './CameraController';
import { CoinManager } from './CoinManager';
import { resolveCollisions } from './CollisionSystem';
import {
  ActivePowerUpState,
  GameInputAction,
  GraphicsQuality,
  LANE_POSITIONS,
  PowerUpType,
  ZONES,
} from './GameState';
import { ObstacleManager } from './ObstacleManager';
import { PlayerController } from './PlayerController';
import { PowerUpManager } from './PowerUpManager';
import { SegmentManager } from './SegmentManager';

const _skyColorA = new THREE.Color();
const _skyColorB = new THREE.Color();
const _fogColorA = new THREE.Color();
const _fogColorB = new THREE.Color();
const _sunColorA = new THREE.Color();
const _sunColorB = new THREE.Color();
const _hemiSkyA = new THREE.Color();
const _hemiSkyB = new THREE.Color();
const _hemiGndA = new THREE.Color();
const _hemiGndB = new THREE.Color();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

const isMobileDevice =
  typeof navigator !== 'undefined' &&
  (/iPhone|iPad|iPod|Android|Mobile/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

const _zenithA = new THREE.Color();
const _zenithB = new THREE.Color();

export class GameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private resizeObserver: ResizeObserver | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;

  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private skyDome: SkyDome;
  private ocean: MediterraneanOcean;

  private player: PlayerController;
  private cameraCtrl: CameraController;
  private segmentMgr: SegmentManager;
  private obstacleMgr: ObstacleManager;
  private coinMgr: CoinManager;
  private powerUpMgr: PowerUpManager;
  private menuTram: THREE.Group;

  private frameId = 0;
  private disposed = false;
  private lastTime = performance.now();
  private elapsed = 0;
  private pausedRendered = false;
  private needsRender = false;
  private currentShadowSize = 2048;
  private unsubAbdouReady: () => void;
  private unsubTramReady: () => void;

  // Run telemetry
  private forwardSpeed = 16.5;
  private introElapsed = RUN_INTRO_DURATION;
  private distanceMeters = 0;
  private score = 0;
  private runCoins = 0;
  private coinStreak = 0;
  private coinStreakTimer = 0;
  private invulnTimer = 0;
  private powerUpTimers = new Map<PowerUpType, { remaining: number; duration: number }>();
  private hudSyncTimer = 0;

  constructor(container: HTMLElement) {
    this.container = container;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    let rendererInstance: THREE.WebGLRenderer;
    try {
      rendererInstance = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl && !isMobileDevice,
        powerPreference: isMobileDevice ? 'default' : 'high-performance',
      });
    } catch {
      try {
        rendererInstance = new THREE.WebGLRenderer({
          antialias: false,
          powerPreference: 'default',
        });
      } catch {
        rendererInstance = new THREE.WebGLRenderer();
      }
    }
    this.renderer = rendererInstance;

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = isMobileDevice
      ? THREE.BasicShadowMap
      : THREE.PCFSoftShadowMap;
    this.renderer.setSize(width, height);
    setTextureMaxAnisotropy(isMobileDevice ? 2 : this.renderer.capabilities.getMaxAnisotropy());

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // Scene & crisp distant horizon fog (keeps foreground & mid-ground 100% clear)
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(ZONES.historic.skyHorizon);
    this.scene.fog = new THREE.Fog(ZONES.historic.fogColor, 115, 260);

    // Studio RoomEnvironment reflection map for realistic metallic & glass IBL
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(58, width / height, 0.2, 270);

    // Physical Sky Dome with Rayleigh gradient & volumetric clouds + Continuous GTA-style Ocean
    this.skyDome = new SkyDome();
    this.scene.add(this.skyDome.mesh);
    this.ocean = new MediterraneanOcean();
    this.scene.add(this.ocean.mesh);

    // Cinematic 3-point outdoor lighting rig
    this.hemiLight = new THREE.HemisphereLight(
      ZONES.historic.ambientSky,
      ZONES.historic.ambientGround,
      0.95
    );
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(ZONES.historic.sunColor, 2.55);
    this.sunLight.position.set(-28, 38, -20);
    this.sunLight.castShadow = !this.isSoftwareGl;
    const initialShadow = isMobileDevice ? 1024 : 2048;
    this.sunLight.shadow.mapSize.set(initialShadow, initialShadow);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 115;
    this.sunLight.shadow.camera.left = -28;
    this.sunLight.shadow.camera.right = 28;
    this.sunLight.shadow.camera.top = 36;
    this.sunLight.shadow.camera.bottom = -20;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.025;
    this.sunLight.shadow.radius = 2.5;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Cool coastal rim/fill light for AAA depth separation
    this.rimLight = new THREE.DirectionalLight(0x9bd3ff, 0.65);
    this.rimLight.position.set(22, 16, 26);
    this.scene.add(this.rimLight);

    this.applyQuality(useGameStore.getState().settings.quality);

    // Core subsystems
    this.segmentMgr = new SegmentManager();
    this.obstacleMgr = new ObstacleManager();
    this.coinMgr = new CoinManager();
    this.powerUpMgr = new PowerUpManager();
    this.player = new PlayerController();
    this.cameraCtrl = new CameraController();

    this.scene.add(this.segmentMgr.container);
    this.scene.add(this.obstacleMgr.container);
    this.scene.add(this.coinMgr.mesh);
    this.scene.add(this.powerUpMgr.container);
    this.scene.add(this.player.root);

    // Kick off GLB tram preloading immediately (parked in right lane so left landmark stays open)
    const tramAsset = createBlueTram();
    this.menuTram = tramAsset.group;
    this.menuTram.position.set(LANE_POSITIONS[2], terrainHeightAt(-18), -18);
    this.scene.add(this.menuTram);

    this.syncAppearance();

    this.unsubAbdouReady = isAbdouReady()
      ? () => {}
      : onAbdouModelReady(() => {
          if (this.disposed) return;
          this.needsRender = true;
          if (!this.isSoftwareGl) {
            this.renderer.compile(this.scene, this.camera);
          }
        });
    this.unsubTramReady = isTramReady()
      ? () => {}
      : onTramModelReady(() => {
          if (this.disposed) return;
          this.needsRender = true;
          if (!this.isSoftwareGl) {
            this.renderer.compile(this.scene, this.camera);
          }
        });

    if (!this.isSoftwareGl) {
      try {
        this.renderer.compile(this.scene, this.camera);
      } catch (err) {
        console.warn('Initial scene compilation skipped:', err);
      }
    }

    window.addEventListener('resize', this.handleResize);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(container);
    }
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.startLoop();
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.needsRender = false;
  };

  private handleContextRestored = () => {
    this.needsRender = true;
    this.handleResize();
  };

  private handleVisibilityChange = () => {
    if (document.hidden) {
      const state = useGameStore.getState();
      if (state.phase === 'playing') {
        state.pauseRun();
      }
    } else {
      this.lastTime = performance.now();
      this.needsRender = true;
    }
  };

  private handleResize = () => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.needsRender = true;
  };

  public requestRender() {
    this.needsRender = true;
  }

  public applyQuality(quality: GraphicsQuality) {
    this.needsRender = true;
    this.rimLight.visible = quality !== 'low';

    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      return;
    }

    const targetShadow = isMobileDevice
      ? (quality === 'low' ? 512 : quality === 'medium' ? 768 : 1024)
      : (quality === 'low' ? 1024 : quality === 'medium' ? 1536 : 2048);
    if (targetShadow !== this.currentShadowSize) {
      this.currentShadowSize = targetShadow;
      this.sunLight.shadow.mapSize.set(targetShadow, targetShadow);
      if (this.sunLight.shadow.map) {
        this.sunLight.shadow.map.dispose();
        this.sunLight.shadow.map = null;
      }
      this.sunLight.shadow.needsUpdate = true;
    }

    const maxDpr = isMobileDevice
      ? (quality === 'low' ? 1.0 : quality === 'medium' ? 1.25 : 1.5)
      : (quality === 'low' ? 1.25 : quality === 'medium' ? 1.75 : 2);
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);
  }

  public syncAppearance() {
    const { selectedCharacter, selectedBoard } = useGameStore.getState();
    this.player.setAppearance(selectedCharacter, selectedBoard);
    this.needsRender = true;
  }

  public startNewRun() {
    this.syncAppearance();
    this.player.reset(0);
    this.segmentMgr.reset(0);
    this.obstacleMgr.reset(-56);
    this.coinMgr.reset();
    this.powerUpMgr.reset();

    this.forwardSpeed = 16.5;
    this.introElapsed = 0;
    this.distanceMeters = 0;
    this.score = 0;
    this.runCoins = 0;
    this.coinStreak = 0;
    this.coinStreakTimer = 0;
    this.invulnTimer = 0;
    this.hudSyncTimer = 0;
    this.pausedRendered = false;
    this.needsRender = true;
    this.lastTime = performance.now();
    this.powerUpTimers.clear();
    this.menuTram.visible = false;

    // Snap camera immediately to close-up hero framing on Abdou
    this.cameraCtrl.snapToIntro(
      this.camera,
      this.player.posX,
      this.player.posY,
      this.player.posZ
    );

    // Spawn starter welcoming coin line right ahead of player
    this.coinMgr.spawnTrailForRow(-18, new Map());
  }

  public returnToMenu() {
    this.player.reset(0);
    this.segmentMgr.reset(0);
    this.obstacleMgr.reset(-56);
    this.coinMgr.reset();
    this.powerUpMgr.reset();
    this.powerUpTimers.clear();
    this.pausedRendered = false;
    this.needsRender = true;
    this.menuTram.visible = true;
    this.menuTram.position.set(LANE_POSITIONS[2], terrainHeightAt(-18), -18);
  }

  public handleInput(action: GameInputAction) {
    const state = useGameStore.getState();
    if (action === 'pause') {
      if (state.activeModal !== 'none') {
        state.setActiveModal('none');
      } else if (state.phase === 'playing') {
        state.pauseRun();
      } else if (state.phase === 'paused') {
        state.resumeRun();
      }
      return;
    }
    if (state.phase !== 'playing' || state.activeModal !== 'none') return;

    audioManager.unlock();
    switch (action) {
      case 'left':
        this.player.moveLeft();
        break;
      case 'right':
        this.player.moveRight();
        break;
      case 'jump':
        this.player.jump();
        break;
      case 'slide':
        this.player.slide();
        break;
      case 'hoverboard':
        this.tryActivateHoverboard();
        break;
    }
  }

  public rotateMenuCamera(deltaX: number, deltaY: number) {
    const yawSensitivity = 0.0062;
    const pitchSensitivity = 0.0048;
    this.cameraCtrl.addMenuOrbit(deltaX * yawSensitivity, deltaY * pitchSensitivity);
  }

  public setMenuCameraDragging(isDragging: boolean) {
    this.cameraCtrl.setMenuDragging(isDragging);
  }

  public zoomMenuCamera(deltaDistance: number) {
    this.cameraCtrl.addMenuZoom(deltaDistance);
  }

  public tryActivateHoverboard() {
    if (this.player.hasHoverboard) return;
    const store = useGameStore.getState();
    if (store.phase !== 'playing') return;
    if (store.consumeHoverboardCharge()) {
      this.activatePowerUp('hoverboard');
    }
  }

  private activatePowerUp(type: PowerUpType) {
    audioManager.playPowerUp();
    const { powerUpLevels } = useGameStore.getState();
    let duration = 10;
    if (type === 'magnet') duration = 8 + powerUpLevels.magnet * 2;
    else if (type === 'shield') duration = 12 + powerUpLevels.shield * 2;
    else if (type === 'boost') duration = 5 + powerUpLevels.boost * 1.1;
    else if (type === 'multiplier') duration = 10 + powerUpLevels.multiplier * 2;
    else if (type === 'hoverboard') duration = 13;

    this.powerUpTimers.set(type, { remaining: duration, duration });
  }

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;

      const now = performance.now();
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(rawDt, 0.05);

      const shouldRender = this.step(dt);
      if (shouldRender) {
        this.renderer.render(this.scene, this.camera);
      }

      if (this.isSoftwareGl) {
        if (shouldRender) {
          this.afterDraw(tick);
        } else {
          this.frameId = window.setTimeout(tick, 100);
        }
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 16);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private step(dt: number): boolean {
    const store = useGameStore.getState();
    const phase = store.phase;

    if (phase === 'paused') {
      if (!this.pausedRendered || this.needsRender) {
        this.pausedRendered = true;
        this.needsRender = false;
        return true;
      }
      return false;
    }

    this.pausedRendered = false;
    this.needsRender = false;
    this.elapsed += dt;

    if (phase === 'menu') {
      this.player.updateMenuIdle(dt, this.elapsed);
      // Gently glide menu showcase tram slightly in idle view
      this.menuTram.position.z = -18 + Math.sin(this.elapsed * 0.4) * 2.5;
      this.updateAtmosphere(0);
      this.cameraCtrl.update(
        this.camera,
        this.player.posX,
        this.player.posY,
        this.player.posZ,
        'menu',
        false,
        0,
        dt,
        this.elapsed
      );
      return true;
    }

    if (phase === 'gameover') {
      this.cameraCtrl.update(
        this.camera,
        this.player.posX,
        this.player.posY,
        this.player.posZ,
        'gameover',
        false,
        0,
        dt,
        this.elapsed
      );
      return true;
    }

    // --- ACTIVE GAMEPLAY STEP ---
    // Update power-up timers
    for (const [key, timer] of this.powerUpTimers.entries()) {
      timer.remaining -= dt;
      if (timer.remaining <= 0) {
        this.powerUpTimers.delete(key);
      }
    }

    const hasBoost = this.powerUpTimers.has('boost');
    const hasMagnet = this.powerUpTimers.has('magnet') || hasBoost;
    const hasShield = this.powerUpTimers.has('shield');
    const hasHoverboard = this.powerUpTimers.has('hoverboard');
    const multiplier = this.powerUpTimers.has('multiplier') ? 2 : 1;

    this.player.hasBoost = hasBoost;
    this.player.hasMagnet = hasMagnet;
    this.player.hasShield = hasShield;
    this.player.hasHoverboard = hasHoverboard;

    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.coinStreakTimer > 0) {
      this.coinStreakTimer -= dt;
      if (this.coinStreakTimer <= 0) this.coinStreak = 0;
    }

    // 1-second slow-motion launch that smoothly ramps up to normal speed at 1.0s
    let introTimeScale = 1.0;
    if (this.introElapsed < RUN_INTRO_DURATION) {
      this.introElapsed = Math.min(RUN_INTRO_DURATION, this.introElapsed + dt);
      const rampT = THREE.MathUtils.smoothstep(
        this.introElapsed,
        RUN_INTRO_HOLD_END,
        RUN_INTRO_DURATION
      );
      introTimeScale = THREE.MathUtils.lerp(0.38, 1.0, rampT);
    }

    // Progressive speed curve (16.5 m/s -> 31 m/s) scaled by slow-mo intro
    const baseSpeed = Math.min(31, 16.5 + this.distanceMeters * 0.0072);
    const targetSpeed = hasBoost ? Math.max(36, baseSpeed * 1.45) : baseSpeed;
    this.forwardSpeed = targetSpeed * introTimeScale;

    // Advance player forward (-Z)
    const dz = this.forwardSpeed * dt;
    this.player.posZ -= dz;
    this.distanceMeters += dz;
    this.score += dz * 1.6 * multiplier;

    // Update world segments & obstacles
    this.segmentMgr.update(this.player.posZ);
    this.obstacleMgr.update(dt * introTimeScale, this.player.posZ, this.distanceMeters, (rowZ, rowMap) => {
      this.coinMgr.spawnTrailForRow(rowZ, rowMap);
      this.powerUpMgr.trySpawnNearRow(rowZ, rowMap);
    });

    this.player.update(dt, this.forwardSpeed, this.elapsed);

    // Update coins & power-ups
    this.coinMgr.update(
      dt * introTimeScale,
      this.player.posX,
      this.player.posY,
      this.player.posZ,
      hasMagnet,
      () => {
        this.runCoins += 1;
        this.score += 10 * multiplier;
        this.coinStreak += 1;
        this.coinStreakTimer = 0.65;
        audioManager.playCoin(this.coinStreak);
      }
    );

    this.powerUpMgr.update(
      dt * introTimeScale,
      this.elapsed,
      this.player.posX,
      this.player.posY,
      this.player.posZ,
      (type) => {
        this.activatePowerUp(type);
      }
    );

    // Collision resolution & same-frame walkable tram roof/ramp grounding
    const isInvincible = hasBoost || this.invulnTimer > 0;
    const collision = resolveCollisions(this.player, this.obstacleMgr.active, isInvincible);
    this.player.syncToGround(collision.roofHeight);

    if (collision.hitObstacle) {
      if (hasHoverboard || hasShield) {
        // Absorb impact!
        if (hasHoverboard) this.powerUpTimers.delete('hoverboard');
        else this.powerUpTimers.delete('shield');
        this.invulnTimer = 1.4;
        collision.hitObstacle.cleared = true;
        collision.hitObstacle.mesh.visible = false;
        this.player.triggerStumble();
        this.cameraCtrl.triggerShake(0.45, 0.35);
        audioManager.playShieldBreak();
      } else {
        // Game Over!
        this.cameraCtrl.triggerShake(0.65, 0.45);
        audioManager.playCrash();
        store.finishRun(this.score, this.runCoins, this.distanceMeters);
        return true;
      }
    }

    // Atmosphere & lights follow player
    const { zone } = this.updateAtmosphere(this.distanceMeters);

    // Camera tracking
    const speedRatio = THREE.MathUtils.clamp((this.forwardSpeed - 16.5) / 15, 0, 1);
    this.cameraCtrl.update(
      this.camera,
      this.player.posX,
      this.player.posY,
      this.player.posZ,
      'playing',
      hasBoost,
      speedRatio,
      dt,
      this.elapsed,
      this.introElapsed
    );

    // Throttled HUD telemetry update (~15Hz) so React doesn't churn every frame
    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.065) {
      this.hudSyncTimer = 0;
      const activeList: ActivePowerUpState[] = [];
      for (const [type, val] of this.powerUpTimers.entries()) {
        activeList.push({ type, remaining: val.remaining, duration: val.duration });
      }
      store.updateHudTelemetry({
        score: this.score,
        runCoins: this.runCoins,
        distance: this.distanceMeters,
        speedKmh: this.forwardSpeed * 3.2,
        multiplier,
        currentZone: zone,
        activePowerUps: activeList,
      });
    }
    return true;
  }

  private updateAtmosphere(distanceMeters: number) {
    const { zone, nextZone, blend } = getZoneAtDistance(distanceMeters);
    const zA = ZONES[zone];
    const zB = ZONES[nextZone];

    _skyColorA.setHex(zA.skyHorizon);
    _skyColorB.setHex(zB.skyHorizon);
    _skyColorA.lerp(_skyColorB, blend);
    (this.scene.background as THREE.Color).copy(_skyColorA);

    _zenithA.setHex(zA.skyTop);
    _zenithB.setHex(zB.skyTop);
    _zenithA.lerp(_zenithB, blend);

    _fogColorA.setHex(zA.fogColor);
    _fogColorB.setHex(zB.fogColor);
    _fogColorA.lerp(_fogColorB, blend);
    (this.scene.fog as THREE.Fog).color.copy(_fogColorA);

    _sunColorA.setHex(zA.sunColor);
    _sunColorB.setHex(zB.sunColor);
    _sunColorA.lerp(_sunColorB, blend);
    this.sunLight.color.copy(_sunColorA);
    this.sunLight.intensity = THREE.MathUtils.lerp(zA.sunIntensity, zB.sunIntensity, blend);

    _hemiSkyA.setHex(zA.ambientSky);
    _hemiSkyB.setHex(zB.ambientSky);
    _hemiSkyA.lerp(_hemiSkyB, blend);
    this.hemiLight.color.copy(_hemiSkyA);

    _hemiGndA.setHex(zA.ambientGround);
    _hemiGndB.setHex(zB.ambientGround);
    _hemiGndA.lerp(_hemiGndB, blend);
    this.hemiLight.groundColor.copy(_hemiGndA);

    // Move directional shadow frustum & SkyDome with player along road curves
    const pz = this.player.posZ;
    const roadX = roadCenterXAt(pz - 10);
    const isSunset = zone === 'sablettes' || (nextZone === 'sablettes' && blend > 0.45);
    this.sunLight.position.set(roadX - 28, isSunset ? 20 : 38, pz - 24);
    this.sunLight.target.position.set(roadX, terrainHeightAt(pz - 10), pz - 10);
    this.sunLight.target.updateMatrixWorld();

    this.rimLight.position.set(roadX + 22, 16, pz + 18);

    const sunElev = THREE.MathUtils.lerp(
      zone === 'sablettes' ? 0.14 : 0.34,
      nextZone === 'sablettes' ? 0.14 : 0.34,
      blend
    );
    const sunsetBlend =
      zone === 'sablettes' ? 1 - blend : nextZone === 'sablettes' ? blend : 0;

    this.skyDome.update(
      this.elapsed,
      this.camera.position,
      _zenithA,
      _skyColorA,
      _sunColorA,
      sunElev
    );
    this.ocean.update(
      this.elapsed,
      pz,
      _zenithA,
      _skyColorA,
      _fogColorA,
      _sunColorA,
      sunElev,
      sunsetBlend
    );

    return { zone, nextZone, blend };
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.resizeObserver?.disconnect();
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.unsubAbdouReady();
    this.unsubTramReady();

    this.skyDome.dispose();
    this.ocean.dispose();
    this.segmentMgr.dispose();
    this.obstacleMgr.dispose();
    this.powerUpMgr.dispose();
    this.player.dispose();
    this.coinMgr.dispose();
    (this.scene.environment as THREE.Texture | null)?.dispose();
    textureLibrary.disposeAll();
    this.renderer.dispose();

    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
