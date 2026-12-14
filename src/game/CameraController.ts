import * as THREE from 'three';
import { GamePhase } from './GameState';
import { TrackPose, trackPoseAt } from '../world/MostaWorld';

const _targetPos = new THREE.Vector3();
const _lookAt = new THREE.Vector3();
const _playerPose: TrackPose = { wx: 0, wy: 0, wz: 0, yaw: 0, macroYaw: 0 };
const _aheadPose: TrackPose = { wx: 0, wy: 0, wz: 0, yaw: 0, macroYaw: 0 };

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

  // Track-tangent smoothed chase states (handles 90° virages smoothly on all devices)
  private smoothCamYaw = 0;
  private smoothCamY = 4.7;
  private smoothLateral = 0;
  private smoothLookX = 0;
  private smoothLookY = 1.55;
  private smoothLookZ = -12;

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
    const pPose = trackPoseAt(playerZ, _playerPose);
    const portrait = this.getPortraitFactor(camera.aspect);

    const fov = 44 + portrait * 5;
    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }

    const cosY = Math.cos(pPose.yaw);
    const sinY = Math.sin(pPose.yaw);
    const px = pPose.wx + playerX * cosY;
    const pz = pPose.wz - playerX * sinY;
    const py = pPose.wy + Math.max(playerY * 0.75, 0);

    const rightOffset = 0.52 * (1 - portrait * 0.25);
    const backDist = 2.85 + portrait * 0.65;

    camera.position.set(
      px + rightOffset * cosY + sinY * backDist,
      py + 1.48,
      pz - rightOffset * sinY + cosY * backDist
    );
    _lookAt.set(px - sinY * 1.2, py + 1.15, pz - cosY * 1.2);
    camera.lookAt(_lookAt);

    this.smoothCamYaw = pPose.yaw;
    this.smoothCamY = pPose.wy + 4.7 + portrait * 0.45;
    this.smoothLateral = playerX * (0.65 - portrait * 0.12);
    this.smoothLookX = _lookAt.x;
    this.smoothLookY = _lookAt.y;
    this.smoothLookZ = _lookAt.z;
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
    _elapsed: number,
    introElapsed = RUN_INTRO_DURATION
  ) {
    const pPose = trackPoseAt(playerZ, _playerPose);
    const groundY = pPose.wy;
    const portrait = this.getPortraitFactor(camera.aspect);

    const cosP = Math.cos(pPose.yaw);
    const sinP = Math.sin(pPose.yaw);
    const playerWorldX = pPose.wx + playerX * cosP;
    const playerWorldZ = pPose.wz - playerX * sinP;

    if (phase === 'menu') {
      this.smoothCamYaw = pPose.yaw;
      if (this.idleResumeTimer > 0) {
        this.idleResumeTimer -= dt;
      } else if (!this.isUserControlling) {
        this.targetMenuYaw += dt * 0.09;
      }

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

      const focusX = playerWorldX;
      const focusY = groundY + 1.25;
      const focusZ = playerWorldZ;

      const cosPit = Math.cos(this.currentMenuPitch);
      const sinPit = Math.sin(this.currentMenuPitch);
      const orbitYaw = this.currentMenuYaw + pPose.yaw;
      const sinY = Math.sin(orbitYaw);
      const cosY = Math.cos(orbitYaw);

      _targetPos.set(
        focusX + sinY * cosPit * this.currentMenuDist,
        focusY + sinPit * this.currentMenuDist + portrait * 0.25,
        focusZ + cosY * cosPit * this.currentMenuDist
      );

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

    // Damped heading tracks the 90° virage and Montée return curves smoothly without snapping
    this.smoothCamYaw = THREE.MathUtils.damp(this.smoothCamYaw, pPose.yaw, 7.2, dt);
    const cosCam = Math.cos(this.smoothCamYaw);
    const sinCam = Math.sin(this.smoothCamYaw);

    const distBack = (hasBoost ? 9.4 : 8.4) + portrait * 1.45;
    const defaultFov = (hasBoost ? 72 : 58 + speedRatio * 5) + portrait * 11;

    const targetLateral = playerX * (0.65 - portrait * 0.12);
    this.smoothLateral = THREE.MathUtils.damp(this.smoothLateral, targetLateral, 9, dt);

    const targetCamY = groundY + Math.max(playerY * 0.6, 0) + 4.7 + portrait * 0.45;
    this.smoothCamY = THREE.MathUtils.damp(this.smoothCamY, targetCamY, 8, dt);

    // Anchor camera cleanly along smoothCamYaw behind track centerline + damped lateral shift
    const desiredX = pPose.wx + this.smoothLateral * cosCam + sinCam * distBack;
    const desiredZ = pPose.wz - this.smoothLateral * sinCam + cosCam * distBack;
    const desiredY = this.smoothCamY;

    // Look ahead along the curve so upcoming turns, coins & vehicles are visible around corners
    const aheadPose = trackPoseAt(playerZ - 13, _aheadPose);
    const aheadLat = playerX * 0.18;
    const rawLookX =
      (aheadPose.wx + aheadLat * Math.cos(aheadPose.yaw)) * 0.72 + playerWorldX * 0.28;
    const rawLookZ =
      (aheadPose.wz - aheadLat * Math.sin(aheadPose.yaw)) * 0.72 + playerWorldZ * 0.28;
    const rawLookY =
      aheadPose.wy * 0.4 + groundY * 0.6 + 1.55 + playerY * 0.45 - portrait * 0.2;

    if (phase === 'playing' && introElapsed < RUN_INTRO_DURATION) {
      const drift = THREE.MathUtils.clamp(introElapsed / RUN_INTRO_HOLD_END, 0, 1);
      const zoomOutT = THREE.MathUtils.smoothstep(
        introElapsed,
        RUN_INTRO_HOLD_END,
        RUN_INTRO_DURATION
      );

      const zoomRight = (0.52 - 0.18 * drift) * (1 - portrait * 0.25);
      const zoomBack = 2.85 + portrait * 0.65 + 0.32 * drift;
      const zoomPosX = playerWorldX + zoomRight * cosP + sinP * zoomBack;
      const zoomPosY = groundY + Math.max(playerY * 0.75, 0) + 1.48 + 0.08 * drift;
      const zoomPosZ = playerWorldZ - zoomRight * sinP + cosP * zoomBack;

      const zoomLookX = playerWorldX - sinP * 1.2;
      const zoomLookY = groundY + Math.max(playerY * 0.75, 0) + 1.15;
      const zoomLookZ = playerWorldZ - cosP * 1.2;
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
        THREE.MathUtils.lerp(zoomLookX, rawLookX, zoomOutT),
        THREE.MathUtils.lerp(zoomLookY, rawLookY, zoomOutT),
        THREE.MathUtils.lerp(zoomLookZ, rawLookZ, zoomOutT)
      );
      this.smoothLookX = _lookAt.x;
      this.smoothLookY = _lookAt.y;
      this.smoothLookZ = _lookAt.z;
      camera.lookAt(_lookAt);
      return;
    }

    if (Math.abs(camera.fov - defaultFov) > 0.05) {
      camera.fov = THREE.MathUtils.damp(camera.fov, defaultFov, 7, dt);
      camera.updateProjectionMatrix();
    }

    camera.position.set(desiredX, desiredY, desiredZ);

    if (this.shakeTimer > 0) {
      this.shakeTimer -= dt;
      const decay = Math.max(0, this.shakeTimer / 0.32);
      camera.position.x += (Math.random() - 0.5) * this.shakeIntensity * decay;
      camera.position.y += (Math.random() - 0.5) * this.shakeIntensity * decay;
    }

    this.smoothLookX = rawLookX;
    this.smoothLookY = THREE.MathUtils.damp(this.smoothLookY, rawLookY, 12, dt);
    this.smoothLookZ = rawLookZ;
    _lookAt.set(this.smoothLookX, this.smoothLookY, this.smoothLookZ);
    camera.lookAt(_lookAt);
  }
}
