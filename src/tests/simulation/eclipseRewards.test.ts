import { seconds } from '../../domain/shared/units';
import { expect, it } from 'vitest';
import { beginRelease } from '../../domain/combat/release';
import { initialBuild } from '../../domain/progression/growth';
import { control } from '../../simulation/controls';
import { Fighter } from '../../simulation/fighter';
import { room } from './room';

it('칩은 50부터 100 미만일 때만 분할 방출한다', () => {
  const split = (gauge: number) =>
    beginRelease({ kind: 'LOCOMOTION' }, 'black', gauge, { kind: 'melee' }, true);
  expect(split(49.999)).toBeNull();
  expect(split(50)).toMatchObject({ power: 1.1, gaugeCost: 50 });
  expect(split(99.99)).toMatchObject({ power: 1.1, gaugeCost: 50 });
  expect(split(100)).toMatchObject({ power: 2, gaugeCost: 100 });
  expect(
    beginRelease({ kind: 'GUARD', elapsed: seconds(0) }, 'white', 90, { kind: 'melee' }, true),
  ).toBeNull();
});

it('분할 방출 E와 F는 50을 쓰고 반대 색에 132와 264 피해를 준다', () => {
  for (const key of [control.ranged, control.melee]) {
    const { world, run, tap, events } = room();
    world.fighter = new Fighter(world.emit, { ...initialBuild, split: true });
    world.fighter.gauge = 73;
    tap(key);
    run(40);
    const damage = events.reduce(
      (total, e) => (e.type === 'HOMING_HIT' || e.type === 'SLASH_HIT' ? total + e.damage : total),
      0,
    );
    expect(world.fighter.gauge).toBe(23);
    expect(damage).toBeCloseTo(key === control.ranged ? 132 : 264);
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
