import { sceneJourney } from '../../app/playScenes';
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
  expect(counterPlan('normal', true, 0)).toMatchObject({ count: 1, delay: 48, gauge: 16 });
  expect(counterPlan('hard', true, 0)).toMatchObject({
    count: 3,
    delay: 36,
    interval: 15,
    gauge: 10,
  });
  expect(counterPlan('hard', false, 1)).toMatchObject({ count: 2, delay: 40, gauge: 10 });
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
  ).toBe(16);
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
  w.z = -54;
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

for (const stage of [2, 3, 4, 5, 6, 7]) {
  it(stage + '장 비석 및 이동 전용 구역에 들어가면 반격 전조와 잔탄만 끊는다', () => {
    const w = new World(2026, () => {}, 'field', {
      ...sceneJourney('retry-' + stage, 2026)!,
      rating: begin('hard'),
    });
    const f = w.field!,
      e = f.enemies[0]!;
    const { shots, counters } = w.barrage;
    const protectedPoints = [...f.stones.map(({ x, z }) => ({ x, z }))];
    if (stage === 4) protectedPoints.push({ x: -70, z: -49 }, { x: 50, z: -54 });
    if (stage === 5) protectedPoints.push({ x: 0, z: -24 }, { x: -85, z: -122 });
    if (stage === 7) protectedPoints.push({ x: 0, z: -162 }, { x: 3, z: -184 });
    for (const c of f.traversal.sections) protectedPoints.push({ x: c.x, z: c.z });
    for (const point of protectedPoints) {
      w.barrage.clear();
      Object.assign(w, { x: e.x, z: e.z - 3, ground: e.ground });
      e.hp = e.maxHp;
      e.contact(w.tick, e.maxHp, 'black', 1, 0, 0);
      counters.schedule(w, e);
      expect(counters.pending.length).toBe(1);
      w.tick += 36;
      counters.update(w, shots);
      expect(shots.count).toBe(1);
      expect(counters.pending.length).toBe(1);
      shots.spawn('black', 0, 0, 0, 0, 0, 0);
      Object.assign(w, point);
      counters.update(w, shots);
      expect(counters.pending).toHaveLength(0);
      expect(shots.count).toBe(1);
      expect(shots.counter[0]).toBe(0);
      expect(shots.black[0]).toBe(1);
    }
  });
}

it('검은돌가 비탈의 턱에 반격탄의 아랫면이 닿으면 그 뒤까지 가지 않는다', () => {
  const w = new World(2026, () => {}, 'field', {
    ...sceneJourney('retry-2', 2026)!,
    rating: begin('normal'),
  });
  const { shots } = w.barrage;
  Object.assign(w, { x: -7, z: -126, ground: 3.25 });
  shots.spawn('white', -1, 3.35, -126, -10, 0, 0, 4, 0.2);
  shots.counter[0] = 8;
  for (let i = 0; i < 24; i++) w.barrage.update(w, w.x, w.z);
  expect(shots.count).toBe(0);
  expect(w.fighter.hp).toBe(w.fighter.stats.maxHp);
});
