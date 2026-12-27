import { hazards } from '../domain/combat/constants';
import { segmentHitsSphere } from '../simulation/collisionSweep';
import { HZ } from '../simulation/fixedLoop';
import type { World } from '../simulation/worldRuntime';

// 잔광과 바람 소리만을 위한 예측이다. 실제 피격은 다음 틱의 상대 이동으로 판정한다.
export function approachingShot(world: World) {
  const { shots } = world.barrage;
  const height = world.ground + hazards.playerHeight;
  const reach = 5.5;
  let nearest = reach * reach;
  let index = -1;
  for (let i = 0; i < shots.count; i++) {
    if (shots.pause[i]) continue;
    const x = shots.x[i]!,
      y = shots.y[i]!,
      z = shots.z[i]!;
    const dx = x - world.x,
      dy = y - height,
      dz = z - world.z;
    const distance = dx * dx + dy * dy + dz * dz;
    if (distance >= nearest) continue;
    const vx = shots.vx[i]!,
      vy = shots.vy[i]!,
      vz = shots.vz[i]!;
    if (dx * vx + dy * vy + dz * vz >= 0) continue;
    const t = shots.life[i]! / HZ;
    if (
      !segmentHitsSphere(
        dx,
        dy,
        dz,
        dx + vx * t,
        dy + vy * t,
        dz + vz * t,
        hazards.playerRadius + shots.radius[i]!,
      )
    )
      continue;
    if (world.field && world.field.traversal.trace(x, y, z, world.x, height, world.z) < 1) continue;
    nearest = distance;
    index = i;
  }
  if (index < 0) return;
  const rim = hazards.playerRadius + shots.radius[index]!;
  return {
    index,
    x: shots.x[index]!,
    z: shots.z[index]!,
    black: !!shots.black[index],
    near: Math.min(1, (reach - Math.sqrt(nearest)) / (reach - rim)),
  };
}
