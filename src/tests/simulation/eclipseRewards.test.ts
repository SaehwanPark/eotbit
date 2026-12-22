import { seconds } from '../../domain/shared/units';
import { expect, it } from 'vitest';
import { beginRelease } from '../../domain/combat/release';
import { initialBuild } from '../../domain/progression/growth';
import { control } from '../../simulation/controls';
import { Fighter } from '../../simulation/fighter';
import { room } from './room';

it('가드 중에는 칩이 있어도 해방하지 않는다', () => {
  expect(
    beginRelease({ kind: 'GUARD', elapsed: seconds(0) }, 'white', 90, { kind: 'melee' }, true),
  ).toBeNull();
});

it.each([19, 20, 50, 99, 100])('게이지 %i에서 동색 해방의 피해와 잔량을 계산한다', (gauge) => {
  for (const split of [false, true])
    for (const key of [control.ranged, control.melee]) {
      const { world, run, tap, events } = room();
      world.fighter = new Fighter(world.emit, { ...initialBuild, split });
      world.pattern.enemy.polarity = 'white';
      world.locked = world.pattern.enemy;
      world.fighter.gauge = gauge;
      tap(key);
      run(40);
      const damage = events.reduce(
        (total, e) =>
          e.type === 'HOMING_HIT' || e.type === 'SLASH_HIT' ? total + e.damage : total,
        0,
      );
      const spent = gauge < 20 ? 0 : split ? gauge / 2 : gauge;
      expect(world.fighter.gauge).toBe(gauge - spent);
      expect(damage).toBeCloseTo(spent * (split ? 1.1 : 1) * (key === control.ranged ? 1.2 : 2.4));
    }
});

it('잔심 색으로 리듬 전환 시 스태미나 18 회복, 120틱 동안 반대 색만 20% 추가 피해를 준다', () => {
  const { world, run, tap, events } = room();
  const f = new Fighter(world.emit, {
    ...initialBuild,
    cores: { white: null, black: 'afterimage' },
  });
  world.fighter = f;
  f.stamina = 70;
  tap(control.attack);
  run(10);
  tap(control.switch);
  run(2);
  expect(f.stamina).toBe(74);
  expect(f.oppositeMultiplier).toBe(1.2);
  world.pattern.enemy.polarity = 'white';
  tap(control.attack);
  run(11);
  expect(events).toContainEqual(
    expect.objectContaining({ type: 'MELEE_HIT', damage: expect.closeTo(57.6, 8) }),
  );
  run(108);
  expect(f.oppositeMultiplier).toBe(1.2);
  run();
  expect(f.oppositeMultiplier).toBe(1);
});
