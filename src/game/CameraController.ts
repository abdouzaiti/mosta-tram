import * as THREE from 'three';
import { GamePhase } from './GameState';
import { roadCenterXAt, terrainHeightAt } from '../world/MostaWorld';

const _targetPos = new THREE.Vector3();
const _lookAt = new THREE.Vector3();

export const RUN_INTRO_DURATION = 1.0;
export const RUN_INTRO_HOLD_END = 0.45;

export class CameraController {
  private shakeTimer = 0;
  private shakeIntensity = 0;

  // Interactive 360 Orbit controls for Main Menu
  private targetMenuYaw = 0.38;
  private currentMenuYaw = 0.38;
  private targetMenuPitch = 0.24;
  private currentMenuPitch = 0.24;
  private targetMenuDist = 5.6;
  private currentMenuDist = 5.6;
  private idleResumeTimer = 0;
  private isUserControlling = false;

  public triggerShake(intensity = 0.4, duration = 0.32) {
    this.shakeIntensity = intensity;
    this.shakeTimer = duration;
  }

  public addMenuOrbit(deltaYaw: number, deltaPitch: number) {
    this.targetMenuYaw += deltaYaw;
    this.targetMenuPitch = THREE.MathUtils.clamp(
      this.targetMenuPitch - deltaPitch,
      0.05,
      0.82
    );
    this.idleResumeTimer = 3.5;
    this.isUserControlling = true;
  }

  public setMenuDragging(isDragging: boolean) {
    this.isUserControlling = isDragging;
    if (isDragging) {
      this.idleResumeTimer = 3.5;
    }
  }

  public addMenuZoom(deltaDist: number) {
    this.targetMenuDist = THREE.MathUtils.clamp(
      this.targetMenuDist + deltaDist,
      3.2,
      9.6
    );
    this.idleResumeTimer = 3.5;
  }

  public resetMenuOrbit() {
    this.targetMenuYaw = 0.38;
    this.targetMenuPitch = 0.24;
    this.targetMenuDist = 5.6;
    this.idleResumeTimer = 0;
    this.isUserControlling = false;
  }

  private getPortraitFactor(aspect: number): number {
    return THREE.MathUtils.clamp((1.0 - aspect) / 0.55, 0, 1);
  }

  /**
   * Immediately snaps the camera to the close-up hero framing on Abdou
   * for frame 0 of a new run so there is no awkward sweep from the menu camera.
   */
  public snapToIntro(
    camera: THREE.PerspectiveCamera,
    playerX: number,
    playerY: number,
    playerZ: number
  ) {
    const groundY = terrainHeightAt(playerZ);
    const portrait = this.getPortraitFactor(camera.aspect);

    const fov = 44 + portrait * 5;
    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }

    camera.position.set(
      playerX + 0.52 * (1 - portrait * 0.25),
      groundY + Math.max(playerY * 0.75, 0) + 1.48,
      playerZ + 2.85 + portrait * 0.65
    );
    _lookAt.set(playerX, groundY + Math.max(playerY * 0.75, 0) + 1.15, playerZ - 1.2);
    camera.lookAt(_lookAt);
  }

  public update(
    camera: THREE.PerspectiveCamera,
    playerX: number,
    playerY: number,
    playerZ: number,
    phase: GamePhase,
    hasBoost: boolean,
    speedRatio: number,
    dt: number,
    elapsed: number,
    introElapsed = RUN_INTRO_DURATION
  ) {
    const groundY = terrainHeightAt(playerZ);
    const portrait = this.getPortraitFactor(camera.aspect);

    if (phase === 'menu') {
      if (this.idleResumeTimer > 0) {
        this.idleResumeTimer -= dt;
      } else if (!this.isUserControlling) {
        // Slow soothing drift so world stays dynamic and alive
        this.targetMenuYaw += dt * 0.09;
      }

      // Smooth damping
      const dampSpeed = this.isUserControlling ? 18 : 6;
      this.currentMenuYaw = THREE.MathUtils.damp(
        this.currentMenuYaw,
        this.targetMenuYaw,
        dampSpeed,
        dt
      );
      this.currentMenuPitch = THREE.MathUtils.damp(
        this.currentMenuPitch,
        this.targetMenuPitch,
        dampSpeed,
        dt
      );
      const desiredDist = this.targetMenuDist + portrait * 1.5;
      this.currentMenuDist = THREE.MathUtils.damp(
        this.currentMenuDist,
        desiredDist,
        6,
        dt
      );

      const focusX = playerX;
      const focusY = groundY + 1.25;
      const focusZ = playerZ;

      const cosP = Math.cos(this.currentMenuPitch);
      const sinP = Math.sin(this.currentMenuPitch);
      const sinY = Math.sin(this.currentMenuYaw);
      const cosY = Math.cos(this.currentMenuYaw);

      _targetPos.set(
        focusX + sinY * cosP * this.currentMenuDist,
        focusY + sinP * this.currentMenuDist + (portrait * 0.25),
        focusZ + cosY * cosP * this.currentMenuDist
      );

      // Framed right on Abdou, slightly shifted for mobile dock
      _lookAt.set(
        focusX,
        focusY - (portrait > 0.4 ? 0.12 : 0.04),
        focusZ
      );

      const menuFov = 52 + portrait * 8;
      if (Math.abs(camera.fov - menuFov) > 0.05) {
        camera.fov = THREE.MathUtils.damp(camera.fov, menuFov, 6, dt);
        camera.updateProjectionMatrix();
      }

      camera.position.lerp(_targetPos, Math.min(1, dt * 14));
      camera.lookAt(_lookAt);
      return;
    }

    // Default gameplay chase camera targets (widened on portrait phones so all 3 lanes stay clear)
    const defaultFov = (hasBoost ? 72 : 58 + speedRatio * 5) + portrait * 11;
    const desiredZ = playerZ + (hasBoost ? 9.4 : 8.4) + portrait * 1.45;
    const playerWorldX = roadCenterXAt(playerZ) + playerX;
    const camCenterX = roadCenterXAt(playerZ + 5.5);
    const desiredX = camCenterX + playerX * (0.65 - portrait * 0.12);
    const desiredY = groundY + Math.max(playerY * 0.6, 0) + 4.7 + portrait * 0.45;

    const aheadY = terrainHeightAt(playerZ - 14);
    const aheadX = roadCenterXAt(playerZ - 14);
    const defaultLookX = aheadX * 0.72 + playerWorldX * 0.28 - playerX * 0.1;
    const defaultLookY =
      aheadY * 0.4 + groundY * 0.6 + 1.55 + playerY * 0.45 - portrait * 0.2;
    const defaultLookZ = playerZ - 12;

    if (phase === 'playing' && introElapsed < RUN_INTRO_DURATION) {
      // 1-second slow-motion zoomed intro: hold tight on Abdou, then smoothly zoom out to default camera
      const drift = THREE.MathUtils.clamp(introElapsed / RUN_INTRO_HOLD_END, 0, 1);
      const zoomOutT = THREE.MathUtils.smoothstep(
        introElapsed,
        RUN_INTRO_HOLD_END,
        RUN_INTRO_DURATION
      );

      const zoomPosX = playerX + (0.52 - 0.18 * drift) * (1 - portrait * 0.25);
      const zoomPosY = groundY + Math.max(playerY * 0.75, 0) + 1.48 + 0.08 * drift;
      const zoomPosZ = playerZ + 2.85 + portrait * 0.65 + 0.32 * drift;

      const zoomLookX = playerX;
      const zoomLookY = groundY + Math.max(playerY * 0.75, 0) + 1.15;
      const zoomLookZ = playerZ - 1.2;
      const zoomFov = 44 + portrait * 5;

      const nextFov = THREE.MathUtils.lerp(zoomFov, defaultFov, zoomOutT);
      if (Math.abs(camera.fov - nextFov) > 0.05) {
        camera.fov = nextFov;
        camera.updateProjectionMatrix();
      }

      camera.position.set(
        THREE.MathUtils.lerp(zoomPosX, desiredX, zoomOutT),
        THREE.MathUtils.lerp(zoomPosY, desiredY, zoomOutT),
        THREE.MathUtils.lerp(zoomPosZ, desiredZ, zoomOutT)
      );
      _lookAt.set(
        THREE.MathUtils.lerp(zoomLookX, defaultLookX, zoomOutT),
        THREE.MathUtils.lerp(zoomLookY, defaultLookY, zoomOutT),
        THREE.MathUtils.lerp(zoomLookZ, defaultLookZ, zoomOutT)
      );
      camera.lookAt(_lookAt);
      return;
    }

    if (Math.abs(camera.fov - defaultFov) > 0.05) {
      camera.fov = THREE.MathUtils.damp(camera.fov, defaultFov, 7, dt);
      camera.updateProjectionMatrix();
    }

    camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredX, 9, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredY, 8, dt);
    camera.position.z = desiredZ;

    if (this.shakeTimer > 0) {
      this.shakeTimer -= dt;
      const decay = Math.max(0, this.shakeTimer / 0.32);
      camera.position.x += (Math.random() - 0.5) * this.shakeIntensity * decay;
      camera.position.y += (Math.random() - 0.5) * this.shakeIntensity * decay;
    }

    _lookAt.set(defaultLookX, defaultLookY, defaultLookZ);
    camera.lookAt(_lookAt);
  }
}
