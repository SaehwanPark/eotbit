import { expect, it } from 'vitest';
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
