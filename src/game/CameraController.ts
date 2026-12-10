import * as THREE from 'three';
import { GamePhase } from './GameState';
import { terrainHeightAt } from '../world/MostaWorld';

const _targetPos = new THREE.Vector3();
const _lookAt = new THREE.Vector3();

export class CameraController {
  private shakeTimer = 0;
  private shakeIntensity = 0;

  public triggerShake(intensity = 0.4, duration = 0.32) {
    this.shakeIntensity = intensity;
    this.shakeTimer = duration;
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
    elapsed: number
  ) {
    const groundY = terrainHeightAt(playerZ);

    if (phase === 'menu') {
      // Hero three-quarter view showing runner in foreground + Mostaganem avenue & Blue Tram behind
      const orbitX = Math.sin(elapsed * 0.28) * 1.1;
      _targetPos.set(2.3 + orbitX, groundY + 2.3, playerZ + 5.2);
      _lookAt.set(-0.2, groundY + 1.45, playerZ - 8.5);
      camera.fov = THREE.MathUtils.damp(camera.fov, 54, 6, dt);
      camera.updateProjectionMatrix();
      camera.position.lerp(_targetPos, Math.min(1, dt * 5));
      camera.lookAt(_lookAt);
      return;
    }

    // Gameplay chase camera: follows lane smoothly with gentle speed-adaptive FOV
    const targetFov = hasBoost ? 72 : 58 + speedRatio * 5;
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 7, dt);
      camera.updateProjectionMatrix();
    }

    const desiredX = playerX * 0.65;
    const desiredY = groundY + Math.max(playerY * 0.6, 0) + 4.7;
    const desiredZ = playerZ + (hasBoost ? 9.4 : 8.4);

    camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredX, 9, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredY, 8, dt);
    camera.position.z = desiredZ;

    if (this.shakeTimer > 0) {
      this.shakeTimer -= dt;
      const decay = Math.max(0, this.shakeTimer / 0.32);
      camera.position.x += (Math.random() - 0.5) * this.shakeIntensity * decay;
      camera.position.y += (Math.random() - 0.5) * this.shakeIntensity * decay;
    }

    const aheadY = terrainHeightAt(playerZ - 14);
    _lookAt.set(
      playerX * 0.35,
      aheadY * 0.4 + groundY * 0.6 + 1.55 + playerY * 0.45,
      playerZ - 12
    );
    camera.lookAt(_lookAt);
  }
}
