import assert from 'node:assert/strict';
import { generatorVersion, onRoute, stageId, type Site } from '../src/domain/world/graph';
import { planHighland } from '../src/domain/world/highland';
import { Terrain } from '../src/domain/world/terrain';
import type { Spawn } from '../src/domain/world/placement';

const maxDot = Math.cos((120 * Math.PI) / 180);
const budgets = new Set([0, 3, 6, 9]);
let sites = 0,
  arenas = 0,
  points = 0;
function checkSquad(site: Site, squad: Spawn[]) {
  arenas++;
  const white = squad.filter((s) => s.polarity === 'white'),
    black = squad.filter((s) => s.polarity === 'black');
  assert.ok(
    squad.length && budgets.has(white.length) && budgets.has(black.length),
    '색별 트리오 수',
  );
  for (const a of white)
    for (const b of black) {
      const x = a.x - site.x,
        z = a.z - site.z,
        u = b.x - site.x,
        v = b.z - site.z;
      assert.ok((x * u + z * v) / (Math.hypot(x, z) * Math.hypot(u, v)) <= maxDot, '색 사이 각도');
    }
  for (const a of squad)
    for (const b of squad)
      if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 1.45, '스폰 중첩');
}

for (let seed = 0; seed < 1000; seed++) {
  let where = '초기 생성';
  try {
    const first = planHighland(seed),
      repeat = planHighland(seed),
      decorated = planHighland(seed, 3);
    assert.deepEqual(first, repeat, '시드 재현');
    assert.deepEqual(first.spawns, decorated.spawns, '장식 소비량 독립');
    assert.equal(first.terrainSeed, decorated.terrainSeed);
    const { graph, terrainSeed, props, spawns } = first;
    const terrain = new Terrain(graph, terrainSeed);
    const reachable = new Set([0]);
    for (const site of graph.sites) {
      where = site.id + ' ' + site.name;
      sites++;
      assert.ok(reachable.has(site.id), '입구에서 도달 불가');
      const outgoing = graph.routes.filter((r) => r.from === site);
      assert.equal(outgoing.length === 0, site.kind === 'eclipse', '막힌 길');
      for (const route of outgoing) {
        assert.ok(route.to.id > site.id, '경로 순환');
        reachable.add(route.to.id);
      }
      assert.equal(terrain.getTerrainHeight(site.x, site.z), site.elevation, '중심 높이');
      for (const p of props)
        assert.ok(
          Math.hypot(p.x - site.x, p.z - site.z) - p.radius > site.flatRadius / 2,
          '중앙 장애물',
        );
      if (site.kind === 'arena' || site.kind === 'branch')
        checkSquad(
          site,
          spawns.filter((s) => s.site === site),
        );
    }
    for (const route of graph.routes) {
      where = route.from.id + '→' + route.to.id;
      const nearby = props.filter(
        (p) => Math.min(Math.abs(p.z - route.from.z), Math.abs(p.z - route.to.z)) < 42,
      );
      let previous = route.from.elevation;
      for (let n = 0; n <= 100; n++) {
        points++;
        const { x, z } = onRoute(route, n / 100);
        assert.ok(terrain.edgeDistance(x, z) < -2.5, '통로 폭 부족');
        const now = terrain.getTerrainHeight(x, z);
        assert.ok(Math.abs(previous - now) < 0.55, '통로 단차');
        previous = now;
        for (const p of nearby)
          assert.ok((p.x - x) ** 2 + (p.z - z) ** 2 > (2.5 + p.radius) ** 2, '통로 장애물');
      }
    }
  } catch (error) {
    console.error({ stageId, generatorVersion, seed, where });
    throw error;
  }
}
console.log({ stageId, generatorVersion, seeds: 1000, sites, arenas, points });
