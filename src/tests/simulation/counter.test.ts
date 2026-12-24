import { it, expect } from 'vitest';
import { counterPlan } from '../../domain/combat/counter';
import { resolveDefense } from '../../domain/combat/defense';
import { seconds } from '../../domain/shared/units';
import { newJourney } from '../../domain/progression/journey';
import { begin } from '../../domain/progression/difficulty';
import { World, type GameEvent } from '../../simulation/worldRuntime';
import { ProjectilePool } from '../../simulation/projectilePool';

it('같은 틱의 정예 세 발과 일반 두 발, 쉬움 제외', () => {
  expect(counterPlan('easy', true, 0)).toBeNull();
  expect(counterPlan('normal', true, 0)).toMatchObject({ count: 1, delay: 48 });
  expect(counterPlan('hard', true, 0)).toMatchObject({ count: 3, delay: 36, interval: 15 });
  expect(counterPlan('hard', false, 1)).toMatchObject({ count: 2, delay: 40 });
});

it.each([4, 5, 6])('반격탄 수급 %i에서 일반·완벽+오라와 이색 방어를 구별한다', (counterGauge) => {
  const shot = { kind: 'projectile', polarity: 'white', damage: 8, counterGauge } as const;
  const guard = {
    polarity: 'white',
    inGuardArc: true,
    auraActive: false,
    action: { kind: 'GUARD', elapsed: seconds(0.3) },
  } as const;
  expect(resolveDefense(guard, shot).gaugeDelta).toBe(counterGauge);
  expect(resolveDefense({ ...guard, polarity: 'black' }, shot)).toMatchObject({
    type: 'PIERCE',
    damage: 4.4,
  });
  expect(
    resolveDefense({ ...guard, action: { kind: 'DODGE', elapsed: seconds(0), isStep: true } }, shot)
      .type,
  ).toBe('EVADE');
  const perfect = resolveDefense(
    { ...guard, action: { kind: 'GUARD', elapsed: seconds(0) } },
    shot,
  );
  const aura = resolveDefense({ ...guard, auraActive: true, inGuardArc: false }, shot);
  expect(perfect.gaugeDelta + aura.gaugeDelta).toBe(3 * counterGauge);
  expect(
    resolveDefense(guard, { kind: 'projectile', damage: 8, polarity: 'white' }).gaugeDelta,
  ).toBe(8);
});

it('낙사와 빈 공간 없는 위치는 제외하고 두 번째 발만 새 위치를 조준한다', () => {
  const log: GameEvent[] = [];
  const w = new World(2026, (e) => log.push(e), 'field', {
    ...newJourney(2026),
    rating: begin('hard'),
  });
  const e = w.field!.enemies[0]!,
    { counters, shots } = w.barrage;
  e.hurt(e.hp, w.tick);
  counters.schedule(w, e);
  expect(counters.pending).toHaveLength(0);
  w.respawn();
  e.contact(0, e.hp, 'black', 1, 0, 0);
  e.x = 10000;
  counters.schedule(w, e);
  expect(log.at(-1)?.type).toBe('COUNTER_SKIPPED');
  e.x = w.x;
  e.z = w.z - 1.5;
  counters.schedule(w, e);
  const o = counters.pending[0]!;
  expect(Math.hypot(o.x - w.x, o.z - w.z)).toBeGreaterThanOrEqual(2);
  w.tick = 35;
  counters.update(w, shots);
  expect(shots.count).toBe(0);
  w.tick = 36;
  counters.update(w, shots);
  const vx = shots.vx[0];
  w.x += 4;
  w.tick = 51;
  counters.update(w, shots);
  expect(shots.vx[0]).toBe(vx);
  expect(shots.vx[1]).not.toBe(vx);
  w.respawn();
  expect(shots.count).toBe(0);
  expect(counters.pending).toHaveLength(0);
});
it('슬롯 이동과 재사용 시 반격탄 구분을 보존한다', () => {
  const p = new ProjectilePool(2);
  const spawn = () => p.spawn('white', 0, 0, 0, 0, 0, 0);
  spawn();
  spawn();
  p.counter[1] = 5;
  p.remove(0);
  spawn();
  expect([...p.counter]).toEqual([5, 0]);
});
