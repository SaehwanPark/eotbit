import type { EntityId } from '../shared/units';
import { damageScale, type Polarity } from './polarity';
import { release } from './constants';
import type { Release } from './release';

export interface VisibleTarget {
  readonly id: EntityId;
  readonly polarity: Polarity;
  readonly hp: number;
  readonly distanceSquared: number;
}

// 발사 순간에만 계획을 만든다. 실제 HP나 처치 순서는 탄이 도착하기 전에 바꾸지 않는다.
export function planBarrage(
  cast: Extract<Release, { type: 'FIRE_HOMING_BARRAGE' }>,
  visible: readonly VisibleTarget[],
  powerScale = 1,
  oppositeBonus = 0,
  oppositeMultiplier = 1,
) {
  const ordered = visible
    .filter((target) => target.hp > 0)
    .sort(
      (a, b) =>
        Number(b.polarity === cast.preferredColor) - Number(a.polarity === cast.preferredColor) ||
        a.distanceSquared - b.distanceSquared ||
        a.id - b.id,
    );
  const targets: (EntityId | null)[] = [];
  const covered = new Set<EntityId>();
  const power = release.projectilePower * cast.power * powerScale;
  for (const target of ordered) {
    const damage =
      power * damageScale(cast.castPolarity, target.polarity, oppositeBonus, oppositeMultiplier);
    let reserved = 0;
    while (reserved < target.hp && targets.length < cast.count) {
      targets.push(target.id);
      covered.add(target.id);
      reserved += damage;
    }
    if (targets.length === cast.count) break;
  }
  // 교전 구역의 모든 살아 있는 적에게 최소 한 발씩 배정해 누락을 막는다.
  for (const target of ordered) {
    if (!covered.has(target.id)) {
      targets.push(target.id);
      covered.add(target.id);
    }
  }
  while (targets.length < cast.count) targets.push(null);
  return targets;
}
