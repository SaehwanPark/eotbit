import { planCrossings, feasible, offset } from '../src/domain/world/crossings';
import assert from 'node:assert/strict';
import {
  generatorVersion,
  onRoute,
  departure,
  stageId,
  type Site,
} from '../src/domain/world/graph';
import { planHighland } from '../src/domain/world/highland';
import { Terrain } from '../src/domain/world/terrain';
import { echoAt, shrinePoint, shrines } from '../src/domain/progression/journey';
import type { Spawn } from '../src/domain/world/placement';

const maxDot = Math.cos((120 * Math.PI) / 180);
const budgets = new Set([0, 3, 6, 9]);
const orders = new Set<string>();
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
    const sections = planCrossings(graph, terrain, first.crossingSeed);
    assert.deepEqual(sections, planCrossings(graph, terrain, repeat.crossingSeed));
    assert.equal(sections.length, 6);
    orders.add(
      sections
        .filter((c) => !c.optional)
        .map((c) => c.name)
        .join(' → '),
    );
    assert.equal(new Set(sections.map((c) => c.name)).size, 6);
    assert.equal(sections.filter((c) => c.optional).length, 2);
    for (const c of sections) {
      where = c.name;
      assert.equal(c.optional, c.route.to.kind === 'branch');
      assert.equal(c.stones[0]?.kind, 'fixed');
      assert.equal(c.stones.at(-1)?.kind, 'fixed');
      assert.ok(feasible(c.stones));
      for (const direction of [-1, 1]) {
        const edge = direction < 0 ? c.stones[0]! : c.stones.at(-1)!;
        const p = offset(c, direction * (c.extent + edge.half + 0.1), 0);
        assert.ok(
          Math.abs(terrain.getTerrainHeight(p.x, p.z) - edge.y) < 0.25,
          '고정석 진출입 단차',
        );
      }
      for (const s of c.stones) {
        for (const p of props)
          assert.ok(Math.hypot(p.x - s.x, p.z - s.z) > p.radius + 0.6, '발판 중앙 장애물');
        assert.ok(terrain.walkable(s.x, s.z), '지면 경계 밖 발판');
      }
    }
    for (const kind of shrines) {
      const stone = shrinePoint(graph, kind);
      const site = graph.main.find((s) => s.kind === kind)!;
      where = '비석 ' + site.id;
      const { ux, uz } = departure(graph, site);
      const x = site.x - 5 * ux,
        z = site.z - 5 * uz;
      const distance = Math.hypot(x - stone.x, z - stone.z);
      assert.ok(distance > 1.17 && distance < 4.5, '복귀 직후 비석 상호작용');
      assert.ok(terrain.walkable(stone.x, stone.z) && terrain.walkable(x, z), '비석 지면');
      for (const p of props) {
        assert.ok(Math.hypot(p.x - x, p.z - z) > p.radius + 0.45, '복귀 위치가 막힘');
        assert.ok(Math.hypot(p.x - stone.x, p.z - stone.z) > p.radius + 0.9, '비석 중첩');
      }
    }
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
      if (site.kind === 'monolith' || site.kind === 'eclipse') {
        const echo = echoAt(graph, site.x, site.z, 1)!;
        assert.ok(
          Math.hypot(site.x - echo.x, site.z - echo.z) > site.flatRadius,
          '잔향은 문 밖에 위치',
        );
        assert.ok(terrain.walkable(echo.x, echo.z), '잔향 회수 위치가 막힘');
        for (const p of props)
          assert.ok(Math.hypot(p.x - echo.x, p.z - echo.z) > p.radius + 0.45, '잔향과 장애물 중첩');
      }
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
      const nearby = props;
      let previous = route.from.elevation;
      const samples = Math.ceil(
        Math.hypot(route.to.x - route.from.x, route.to.z - route.from.z) * 2,
      );
      for (let n = 0; n <= samples; n++) {
        points++;
        const { x, z } = onRoute(route, n / samples);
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
assert.equal(orders.size, 2, '파수꾼 뒤 이동 구간 순서');
console.log({ stageId, generatorVersion, seeds: 1000, sites, arenas, points });
