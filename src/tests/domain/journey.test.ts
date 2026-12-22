import { expect, it } from 'vitest';
import { newJourney, echoAt, canRest } from '../../domain/progression/journey';
import { planHighland } from '../../domain/world/highland';
import { Terrain } from '../../domain/world/terrain';

it('보스방에서 쓰러지면 두 보스 모두 문 밖 통로로 잔향을 옮긴다', () => {
  const plan = planHighland(0);
  const terrain = new Terrain(plan.graph, plan.terrainSeed);
  for (const site of plan.graph.sites.filter(
    (s) => s.kind === 'monolith' || s.kind === 'eclipse',
  )) {
    const drop = echoAt(plan.graph, site.x, site.z, 480)!;
    expect(drop.amount).toBe(480);
    expect(Math.hypot(drop.x - site.x, drop.z - site.z)).toBeGreaterThan(site.flatRadius);
    expect(terrain.walkable(drop.x, drop.z)).toBe(true);
  }
  expect(echoAt(plan.graph, 0, -45, 10)).toEqual({ x: 0, z: -45, amount: 10 });
  expect(echoAt(plan.graph, 0, -45, 0)).toBeNull();
});

it('파수꾼을 넘기 전에는 고원 입구에서만 휴식할 수 있다', () => {
  const game = newJourney(0);
  expect(canRest('entrance', game.bosses)).toBe(true);
  expect(canRest('midpoint', game.bosses)).toBe(false);
  expect(canRest('threshold', { ...game.bosses, monolith: true })).toBe(true);
});
