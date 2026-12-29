import type { Enemy } from '../simulation/enemyRuntime';
import type { World } from '../simulation/worldRuntime';

// Reserve the same space above an enemy for its health bar and its charge cue.
export function hasTargetMarker(world: World, enemy: Enemy) {
  return enemy.hp > 0 && (world.locked === enemy || world.tick - enemy.lastHit < 100);
}
