import * as THREE from 'three';
import { LANE_POSITIONS } from './GameState';
import { ActiveObstacle } from './ObstacleManager';
import { PlayerController } from './PlayerController';
import { terrainHeightAt } from '../world/MostaWorld';

const _pMin = new THREE.Vector3();
const _pMax = new THREE.Vector3();

export interface CollisionOutcome {
  hitObstacle: ActiveObstacle | null;
  roofHeight: number;
}

export function resolveCollisions(
  player: PlayerController,
  obstacles: ActiveObstacle[],
  invulnerable: boolean
): CollisionOutcome {
  player.getHitbox(_pMin, _pMax);
  let roofHeight = 0;

  for (const obs of obstacles) {
    if (obs.cleared) continue;

    const obsX = LANE_POSITIONS[obs.lane];
    const halfW = obs.width * 0.46;
    const halfL = obs.length * 0.48;

    // Quick X broadphase
    if (_pMax.x < obsX - halfW || _pMin.x > obsX + halfW) continue;

    // Check walkable yellow ramp in front (+Z) of tram_ramp
    if (obs.hasRamp) {
      const rampStartZ = obs.z + obs.length * 0.5 + 4.8;
      const rampEndZ = obs.z + obs.length * 0.5 - 0.5;
      if (player.posZ <= rampStartZ && player.posZ >= rampEndZ) {
        const t = THREE.MathUtils.clamp(
          (rampStartZ - player.posZ) / (rampStartZ - rampEndZ),
          0,
          1
        );
        const rHeight = t * obs.height;
        if (rHeight > roofHeight) roofHeight = rHeight;
        continue;
      }
    }

    // Z broadphase
    if (_pMax.z < obs.z - halfL || _pMin.z > obs.z + halfL) continue;

    // Walkable tram roof: only land on top if player is near/above roof height and not jumping upward into its side
    const canSurfRoof =
      obs.walkableRoof &&
      (player.posY >= obs.height - 0.2 ||
        (player.posY >= obs.height - 0.68 && player.verticalVelocity <= 2.5));

    if (canSurfRoof) {
      if (obs.height > roofHeight) roofHeight = obs.height;
      continue;
    }

    const obsGroundY = terrainHeightAt(player.posZ);
    const obsMinY = obsGroundY + obs.clearanceBottom;
    const obsMaxY = obsGroundY + obs.height;

    if (_pMax.y > obsMinY + 0.08 && _pMin.y < obsMaxY - 0.08) {
      if (invulnerable) {
        obs.cleared = true;
        obs.mesh.visible = false;
        continue;
      }
      return { hitObstacle: obs, roofHeight };
    }
  }

  return { hitObstacle: null, roofHeight };
}
