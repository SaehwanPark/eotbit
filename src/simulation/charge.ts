import { hazards, timing } from '../domain/combat/constants';
import { HZ } from './fixedLoop';
import type { Point } from '../domain/world/graph';

export const parryTicks = Math.floor(timing.just * HZ);

// 준비 마지막 틱 다음에 첫 선분을 검사하므로 이미 돌진 중이면 다음 틱부터 센다.
export function contactTicks(
  player: Point,
  origin: Point,
  angle: number,
  untilLaunch: number,
  fieldEnemy = false,
) {
  const dx = player.x - origin.x,
    dz = player.z - origin.z;
  const along = dx * Math.sin(angle) - dz * Math.cos(angle);
  const cross = dx * Math.cos(angle) + dz * Math.sin(angle);
  const radius = hazards.playerRadius + hazards.chargeRadius;
  if (along < 0 || Math.abs(cross) > radius) return Infinity;
  const travel = along - Math.sqrt(radius * radius - cross * cross);
  const steps = Math.max(1, Math.ceil((travel * HZ) / (fieldEnemy ? 18 : hazards.chargeSpeed)));
  // 첫 돌진 틱부터 필드 적은 49회, 보스는 106회까지 선분을 검사한다.
  if (steps > (fieldEnemy ? 49 : 106) + Math.min(0, untilLaunch - 1)) return Infinity;
  return Math.max(1, untilLaunch) + steps - 1;
}
