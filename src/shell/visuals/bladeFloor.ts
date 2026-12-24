import { MathUtils, Quaternion, Vector3, type Group } from 'three';
import type { World } from '../../simulation/worldRuntime';
import { bladeBase, bladeLength } from './bladeTrail';
import { fitGrip } from './grip';

const hand = new Vector3(),
  axis = new Vector3(),
  up = new Vector3(0, 1, 0);
const inverse = new Quaternion();
const length = bladeBase + bladeLength;
const clearance = 0.075;

// 이동과 같은 발판·교량 층을 고른다. 닿지 않는 절벽 아래는 지면으로 쓰지 않는다.
export function floorAt(world: World, x: number, z: number) {
  return world.field?.traversal.surface(world, { x, z }, world) ?? 0;
}

export function stopBlade(world: World, body: Group, blade: Group) {
  const { action, now, airborne } = world.fighter;
  if (action.kind !== 'ATTACK' || action.comboStep !== 3 || action.aerial || airborne) return;
  if (now < action.activeAt || now >= action.end - 1) return;
  const hold = 1 - MathUtils.smoothstep(now - action.recoveryAt, 2, 15);

  const cos = Math.cos(world.facing),
    sin = Math.sin(world.facing);
  inverse.copy(body.quaternion).invert();
  axis.copy(up).applyQuaternion(blade.quaternion).applyQuaternion(body.quaternion);
  const original = axis.y;
  // 검을 기울이면 끝점의 수평 위치도 바뀐다. 경사에서는 바뀐 지면을 다시 확인한다.
  for (let i = 0; i < 4; i++) {
    hand.copy(blade.position);
    hand.y -= 0.89;
    hand.applyQuaternion(body.quaternion);
    hand.y += 0.89 + body.position.y;
    const x = hand.x + length * axis.x,
      z = hand.z + length * axis.z;
    const floor =
      floorAt(world, world.x + cos * x - sin * z, world.z + sin * x + cos * z) - world.ground;
    const stop = Math.abs(floor) <= 0.95 ? floor : 0;
    const vertical = MathUtils.clamp((stop + clearance - hand.y) / length, -0.84, 0.4);
    const y = MathUtils.lerp(Math.max(original, vertical), vertical, hold);
    if (Math.abs(y - axis.y) < 0.0005) break;
    axis.y = 0;
    axis.setLength(Math.sqrt(1 - y * y));
    axis.y = y;
    blade.quaternion.setFromUnitVectors(up, hand.copy(axis).applyQuaternion(inverse));
    fitGrip(blade);
  }
}
