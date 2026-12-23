import { expect, it } from 'vitest';
import { planHighland } from '../../domain/world/highland';
import { Terrain } from '../../domain/world/terrain';
import { onRoute } from '../../domain/world/graph';

it('높이 조회는 타일 경계를 공유하고 경사에서 그려지는 두 삼각형을 따른다', () => {
  const plan = planHighland(2026);
  const t = new Terrain(plan.graph, plan.terrainSeed);
  const height = (x: number, z: number) => t.getTerrainHeight(x, z);
  for (const x of [-1, 0, 63, 127, 191]) {
    for (let z = t.minZ; z < t.maxZ; z += 37) {
      const a = height(x, z),
        b = height(x + 1, z),
        c = height(x, z + 1),
        d = height(x + 1, z + 1);
      expect(height(x + 0.2, z + 0.3)).toBeCloseTo(a * 0.5 + b * 0.2 + c * 0.3, 6);
      expect(height(x + 0.9, z + 0.6)).toBeCloseTo(d * 0.5 + b * 0.4 + c * 0.1, 6);
      expect(height(x + 1, z + 0.5)).toBeCloseTo((b + d) / 2, 6);
    }
  }
  expect(t.walkable(t.maxX + 1, 0)).toBe(false);
});

it('같은 시드의 풀과 바위 수를 바꿔도 길의 높이와 적 위치는 재현된다', () => {
  const game = planHighland(0),
    bare = planHighland(0, 0);
  expect(game.props.length).toBeGreaterThan(0);
  expect(bare.props).toHaveLength(0);
  expect(bare.spawns).toEqual(game.spawns);
  const t = new Terrain(game.graph, game.terrainSeed),
    again = new Terrain(bare.graph, bare.terrainSeed);
  for (const route of game.graph.routes) {
    for (let i = 0; i <= 20; i++) {
      const { x, z } = onRoute(route, i / 20);
      expect(t.walkable(x, z)).toBe(true);
      expect(t.getTerrainHeight(x, z)).toBe(again.getTerrainHeight(x, z));
    }
  }
  for (const s of game.spawns) {
    expect(t.getTerrainHeight(s.x, s.z)).toBeCloseTo(s.site.elevation, 6);
  }
});
