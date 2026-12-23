import { expect, it } from 'vitest';
import { conflict, type Rejection } from '../../domain/world/connections';
import { generateGraph, worldSeeds } from '../../domain/world/graph';

it('생성기 버전, 스테이지, 마스터 시드가 초기 배치를 구분한다', () => {
  const seeds = worldSeeds(0);
  expect(new Set(Object.values(seeds)).size).toBe(4);
  expect(seeds).not.toEqual(worldSeeds(1));
  expect(seeds).not.toEqual(worldSeeds(0, 2));
  expect(seeds).not.toEqual(worldSeeds(0, 1, 1));
  expect(generateGraph(seeds.graph)).toEqual(generateGraph(worldSeeds(0).graph));
});

it('두 갈래 모두 다음 아레나에 합류하고 세 비석과 두 보스의 순서가 고정된다', () => {
  const { main, routes, sites } = generateGraph(worldSeeds(2026).graph);
  expect(main.filter((n) => n.kind !== 'arena').map((n) => n.kind)).toEqual([
    'entrance',
    'monolith',
    'midpoint',
    'threshold',
    'eclipse',
  ]);
  const branches = sites.filter((n) => n.kind === 'branch');
  expect(branches).toHaveLength(2);
  for (const point of branches) {
    expect(routes.filter((r) => r.to === point)).toHaveLength(1);
    expect(routes.filter((r) => r.from === point)).toHaveLength(1);
  }
});

it('바람마루는 다시 등을 돌려 산허리와 정상까지 두 번 감아 오른다', () => {
  const { main } = generateGraph(worldSeeds(2026).graph);
  const angles = main.slice(1).map((s, i) => Math.atan2(s.x - main[i]!.x, main[i]!.z - s.z));
  let turn = 0;
  for (let i = 1; i < angles.length; i++) {
    const d = angles[i]! - angles[i - 1]!;
    turn += Math.atan2(Math.sin(d), Math.cos(d));
  }
  expect(turn).toBeGreaterThanOrEqual(Math.PI * 3);
  expect(turn).toBeLessThanOrEqual(Math.PI * 4);
  expect(main.find((s) => s.kind === 'monolith')?.elevation).toBe(46);
  expect(main.at(-1)?.elevation).toBe(100);
  expect(main.every((s, i) => !i || s.elevation > main[i - 1]!.elevation)).toBe(true);
});

it('시드 0의 다층 유적 후보를 교체하고 같은 경로와 교체 사유를 재현한다', () => {
  function trace(seed: number) {
    const rejected: Rejection[] = [];
    const graph = generateGraph(worldSeeds(seed).graph, (r) => rejected.push(r));
    return { graph, rejected };
  }
  const { graph, rejected } = trace(0);
  expect(trace(0)).toEqual({ graph, rejected });
  expect(rejected[0]).toEqual({ site: 3, from: 1, to: 3, reason: '다른 구역 7' });
  expect(conflict(graph, -1)).toBeNull();
  const reference = trace(2026);
  expect(reference.rejected).toHaveLength(0);
  const summit = graph.main.at(-1)!;
  const polar = (g: typeof graph) =>
    g.sites.map((s) => [
      Math.atan2(s.z - summit.z, s.x - summit.x),
      Math.hypot(s.z - summit.z, s.x - summit.x),
      s.elevation,
    ]);
  const a = polar(graph),
    b = polar(reference.graph);
  for (const i of [0, 1, 2]) expect(a.some((p, j) => p[i] !== b[j]![i])).toBe(true);
});
