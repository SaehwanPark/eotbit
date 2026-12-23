import { patrolPlan, patrolPose } from '../src/domain/world/patrol';
import { primaryRole } from '../src/domain/world/passages';
import {
  planCrossings,
  feasible,
  offset,
  stoneAt,
  type Crossing,
} from '../src/domain/world/crossings';
import assert from 'node:assert/strict';
import {
  generatorVersion,
  worldSeeds,
  generateGraph,
  onRoute,
  departure,
  stageId,
  type Site,
} from '../src/domain/world/graph';
import { planHighland } from '../src/domain/world/highland';
import { conflict, type Rejection } from '../src/domain/world/connections';
import { World } from '../src/simulation/worldRuntime';
import { rideTicks } from '../src/simulation/field/shortcut';
import { echoAt, shrinePoint, shrines } from '../src/domain/progression/journey';
import type { Spawn } from '../src/domain/world/placement';
import { Pilot } from './play/expedition/pilot';
import { cross } from './play/expedition/encounter';

const maxDot = Math.cos((120 * Math.PI) / 180);
const budgets = new Set([0, 3, 6, 9]);
const orders = new Set<string>();
const shapes = new Set<string>();
let replacements = 0;
let firstReplacement: (Rejection & { seed: number }) | undefined;
let sites = 0,
  arenas = 0,
  points = 0,
  traversals = 0,
  jumps = 0;
function checkSquad(site: Site, squad: Spawn[]) {
  arenas++;
  const white = squad.filter((s) => s.polarity === 'white'),
    black = squad.filter((s) => s.polarity === 'black');
  assert.ok(
    squad.length && budgets.has(white.length) && budgets.has(black.length),
    '색별 트리오 수',
  );
  for (const group of new Set(squad.map((s) => s.group))) {
    const trio = squad.filter((s) => s.group === group);
    assert.equal(trio.length, 3);
    assert.equal(new Set(trio.map((s) => s.polarity)).size, 1, '혼색 트리오');
  }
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

function checkLayers(world: World) {
  const field = world.field!,
    path = field.traversal;
  for (const t of path.terraces) {
    const site = t.archer.spawn.site;
    for (const r of field.layout.graph.routes) {
      if (r.from !== site && r.to !== site) continue;
      const length = Math.hypot(r.control.x - site.x, r.control.z - site.z);
      const axis = {
        x: site.x,
        z: site.z,
        ux: (r.control.x - site.x) / length,
        uz: (r.control.z - site.z) / length,
      };
      for (let d = 0; d <= site.flatRadius + 2; d += 0.5) {
        for (const side of [-2.5, 0, 2.5]) {
          const p = offset(axis, d, side);
          assert.ok(
            !path.blockedAt(p) && !Number.isFinite(path.terraceHeight(p)),
            '전투장 진출입로의 벽 또는 경사로',
          );
        }
      }
    }
    assert.equal(path.layer(t, t.y), 'upper');
    const lower = field.terrain.getTerrainHeight(t.x, t.z);
    assert.equal(path.layer(t, lower), 'lower');
    assert.ok(t.y - lower >= 3 && field.canStand(t.x, t.z), '상판 아래 보행 공간');
    assert.ok(field.canStand(t.wind.x, t.wind.z), '상판 기류 장애물');
    const foot = offset(t, 6.8, 0);
    assert.ok(field.canStand(foot.x, foot.z), '경사로 진입');
    assert.ok(
      Math.abs(field.terrain.getTerrainHeight(foot.x, foot.z) - lower) < 0.25,
      '경사로 단차',
    );
  }
  const shelf = path.shelf;
  assert.ok(!field.terrain.walkable(shelf.x, shelf.z), '벼랑 아래층 간섭');
}

function checkLanding(world: World, c: Crossing) {
  for (const tick of [60, 180]) {
    for (let i = 1; i < c.stones.length; i++) {
      const start = stoneAt(c, c.stones[i - 1]!, tick);
      const goal = stoneAt(c, c.stones[i]!, tick);
      world.x = start.x;
      world.z = start.z;
      world.ground = start.y;
      world.yaw = Math.atan2(goal.x - start.x, start.z - goal.z);
      world.field!.traversal.active = c;
      world.view.update(world, true);
      assert.ok(world.view.contains(goal.x, goal.y, goal.z), '다음 착지점 시야');
    }
  }
  world.field!.traversal.active = null;
}

function checkGate(world: World) {
  const field = world.field!,
    gate = field.monolith.arena;
  const axis = { ...gate, ...field.exit };
  field.current = gate;
  world.ground = gate.elevation;
  for (let side = -14; side <= 14; side++) {
    const prev = offset(axis, gate.flatRadius - 1.05, side);
    const next = offset(axis, gate.flatRadius - 0.95, side);
    if (!field.terrain.walkable(next.x, next.z)) continue;
    Object.assign(world, next);
    field.move(world, prev.x, prev.z);
    assert.ok(world.x === prev.x && world.z === prev.z, '선돌지기 관문 우회');
  }
  const { lower, upper } = field.shortcut;
  for (const p of [lower, upper]) {
    assert.ok(field.canStand(p.x, p.z), '바람샘 장애물');
    Object.assign(world, { x: p.x, z: p.z, ground: p.y });
    assert.equal(world.campaign!.nearby(world), null, '바람샘과 비석 중첩');
    assert.equal(field.shortcut.use(world), false, '처치 전 바람샘 우회');
  }
  world.campaign!.update({ bosses: { monolith: true, eclipse: false } });
  const prev = offset(axis, gate.flatRadius - 1.05, 0);
  const next = offset(axis, gate.flatRadius - 0.95, 0);
  Object.assign(world, next);
  field.move(world, prev.x, prev.z);
  assert.ok(world.x === next.x && world.z === next.z, '처치 후 관문이 닫힘');
  Object.assign(world, { x: lower.x, z: lower.z, ground: lower.y });
  assert.equal(field.shortcut.use(world), false, '개방 전 탑승');
  Object.assign(world, { x: upper.x, z: upper.z, ground: upper.y });
  assert.ok(field.shortcut.use(world));
  Object.assign(world, { x: lower.x, z: lower.z, ground: lower.y });
  assert.ok(field.shortcut.use(world));
  for (let tick = 1; tick <= rideTicks; tick++) {
    world.tick = tick;
    field.shortcut.advance(world);
    assert.ok(
      world.ground + 0.01 >= field.terrain.getTerrainHeight(world.x, world.z),
      '지름길 지면 관통',
    );
  }
  assert.equal(world.field!.current, upper.site);
  assert.equal(world.ground, upper.y);
}

// 거리 계산만으로는 착지하는 틱에 움직이는 돌을 놓치는 결함을 찾을 수 없다.
// 전투장과 관문만 비우고 통로 순찰은 살려 둔 채 양쪽 입구에서 이동·점프·검 전환을 재생한다.
function checkJumps(seed: number) {
  const pilot = new Pilot(seed);
  const { field, world } = pilot;
  pilot.campaign.update({ bosses: { monolith: true, eclipse: false } });
  for (const enemy of field.enemies) if (enemy.spawn.site.kind !== 'passage') enemy.hp = 0;
  for (const c of field.traversal.sections) {
    for (const reverse of [false, true]) {
      const entry = reverse ? c.stones.at(-1)! : c.stones[0]!;
      field.current = reverse ? c.route.to : c.route.from;
      world.x = entry.x;
      world.z = entry.z;
      world.ground = entry.y;
      world.yaw = Math.atan2(c.ux, -c.uz) + (reverse ? Math.PI : 0);
      field.traversal.reset(world);
      world.view.update(world, true);
      cross(pilot, c, reverse);
      traversals++;
    }
  }
  assert.ok(!pilot.events.some((e) => e.type === 'RETRY'), '발판 재시도');
  assert.ok(!pilot.events.some((e) => e.type === 'AGGRO'), '발판 위 선제 공격');
  jumps += pilot.events.filter((e) => e.type === 'JUMP').length;
}

let occupied = 0,
  totalPosts = 0;
// 동일 조합의 연속과 주력 세 번의 반복은 경로를 뒤집어도 같다.
function checkSequence(world: World) {
  const {
    layout: { graph, spawns },
    posts,
  } = world.field!;
  function visit(site: Site, previous: Spawn[][]) {
    const pack = spawns.filter((s) => s.site === site);
    const groups = pack.length ? [...previous, pack] : [];
    if (site.kind === 'monolith' || site.kind === 'threshold') {
      const signatures = previous.map((group) =>
        group
          .map((s) => s.role)
          .sort()
          .join(','),
      );
      const roles = previous.map(primaryRole);
      for (let i = 1; i < roles.length; i++) {
        assert.notEqual(signatures[i], signatures[i - 1], '같은 조합 연속');
        if (i > 1 && roles[i] && roles[i] === roles[i - 1])
          assert.notEqual(roles[i], roles[i - 2], '같은 주력 3연속');
      }
    }
    for (const route of graph.routes) {
      if (route.from !== site) continue;
      const guards = posts.filter((s) => s.site.route === route);
      visit(route.to, guards.length ? [...groups, guards] : groups);
    }
  }
  visit(graph.main[0]!, []);
}

function checkPosts(world: World) {
  const field = world.field!;
  const { posts } = field;
  occupied += new Set(posts.map((p) => p.site.route)).size;
  totalPosts += posts.length;
  const ids = new Set(world.enemies.map((e) => e.id));
  assert.equal(ids.size, world.enemies.length);
  for (const post of posts) {
    const { route, flatRadius } = post.site;
    const plan = patrolPlan(world.seed, post);
    for (const t of [0, plan.travel / 2, plan.travel]) {
      const { dx, dz } = patrolPose(plan, t - plan.phase);
      assert(field.canStand(post.x + dx, post.z + dz), '순찰 불가');
    }
    for (const site of field.layout.graph.sites)
      assert(
        Math.hypot(site.x - post.x, site.z - post.z) >= site.flatRadius + flatRadius + 6.49,
        '전투장과 통로 중첩',
      );
    for (const section of field.traversal.sections) {
      for (const stone of section.stones)
        assert(
          Math.hypot(stone.x - post.x, stone.z - post.z) > flatRadius + stone.half + 6.49,
          '발판에 접근',
        );
    }
    assert(
      route.from.kind !== 'entrance' &&
        route.from.kind !== 'monolith' &&
        route.to.kind !== 'eclipse',
    );
    for (const other of posts)
      if (other !== post)
        assert(
          Math.hypot(post.x - other.x, post.z - other.z) >
            flatRadius + other.site.flatRadius + 3.99,
          '통로 추격 겹침',
        );
  }
}

for (let seed = 0; seed < 1000; seed++) {
  let where = '초기 생성';
  try {
    const world = new World(seed, () => {}, 'field');
    const first = world.field!.layout,
      repeat = planHighland(seed),
      decorated = planHighland(seed, 3);
    assert.deepEqual(first, repeat, '시드 재현');
    assert.deepEqual(first.spawns, decorated.spawns, '장식 소비량 독립');
    assert.equal(first.terrainSeed, decorated.terrainSeed);
    const { graph, props, spawns } = first;
    const terrain = world.field!.terrain;
    const sections = world.field!.traversal.sections;
    const traced = generateGraph(worldSeeds(seed).graph, (r) => {
      replacements++;
      firstReplacement ??= { seed, ...r };
    });
    assert.deepEqual(traced, graph);
    assert.equal(conflict(graph, -1), null, '교체 뒤 남은 간섭');
    shapes.add(JSON.stringify(graph.sites.map((s) => [s.x, s.z, s.elevation])));
    where = '석단, 경사로와 하층';
    checkLayers(world);
    assert.deepEqual(sections, planCrossings(graph, terrain, repeat.crossingSeed));
    assert.equal(sections.length, 7);
    orders.add(
      sections
        .filter((c) => !c.optional)
        .map((c) => c.name)
        .join(' → '),
    );
    assert.equal(new Set(sections.map((c) => c.name)).size, 7);
    assert.equal(sections.filter((c) => c.optional).length, 2);
    for (const c of sections) {
      where = c.name;
      assert.equal(c.optional, c.route.to.kind === 'branch');
      assert.equal(c.stones[0]?.kind, 'fixed');
      assert.equal(c.stones.at(-1)?.kind, 'fixed');
      assert.ok(feasible(c.stones));
      checkLanding(world, c);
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
        for (let i = 0; i < 32; i++) {
          const a = (i * Math.PI) / 16;
          const x = site.x + Math.cos(a) * (site.flatRadius - 1);
          const z = site.z + Math.sin(a) * (site.flatRadius - 1);
          assert.ok(
            Math.abs(terrain.getTerrainHeight(x, z) - site.elevation) < 0.01,
            '보스 결투장 경사',
          );
        }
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
    where = '관문과 바람샘';
    checkGate(world);
    const lower = new Set([0]);
    for (const s of graph.sites) {
      if (s.kind === 'monolith' || !lower.has(s.id)) continue;
      for (const r of graph.routes) if (r.from === s) lower.add(r.to.id);
    }
    for (const s of graph.main.filter(
      (s) => s.kind === 'midpoint' || s.kind === 'threshold' || s.kind === 'eclipse',
    ))
      assert.ok(!lower.has(s.id), '선돌지기 없는 우회 경로');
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
    where = '통로 안전 거리';
    checkPosts(world);
    where = '본선과 양쪽 갈림길 편성 순서';
    checkSequence(world);
    where = '발판 양방향 입력';
    checkJumps(seed);
  } catch (error) {
    console.error({ stageId, generatorVersion, seed, where });
    throw error;
  }
}
assert.equal(orders.size, 2, '파수꾼 뒤 이동 구간 순서');
assert.ok(firstReplacement && shapes.size > 1);
console.log({
  stageId,
  generatorVersion,
  seeds: 1000,
  occupied,
  totalPosts,
  sites,
  arenas,
  points,
  traversals,
  jumps,
  shapes: shapes.size,
  replacements,
  firstReplacement,
});
