import { Income } from './check-income';
import { sealZ, mirror } from '../src/domain/world/rift';
import { feasible, stoneAt } from '../src/domain/world/crossings';
import { ruin } from '../src/domain/world/sky';
import { seals } from '../src/domain/world/snow';
import assert from 'node:assert/strict';
import { onRoute } from '../src/domain/world/graph';
import { travelTo } from '../src/domain/progression/travel';
import type { Chapter } from '../src/domain/progression/episode';
import { newJourney } from '../src/domain/progression/journey';
import { GameSave } from '../src/shell/storage/gameSave';
import { World } from '../src/simulation/worldRuntime';

const added = new Map<Chapter, { regular: number; extra: number }>();
function verify(seed: number, stage: Chapter, income: Income) {
  let start = newJourney(seed);
  for (const chapter of [2, 3, 4, 5, 6, 7] as const) {
    if (chapter > stage) break;
    start = travelTo(
      {
        ...start,
        ...(start.stageId === 4 ? { seals } : {}),
        introSeen: true,
        clears: 1,
        bosses: { monolith: true, eclipse: true },
      },
      chapter,
      'entrance',
    )!;
  }
  const world = new World(seed, () => {}, 'field', start);
  const field = world.field!;
  const budget = income.enter(stage, field);
  const { graph, spawns } = field.layout;
  const count = field.enemies.length;
  const ids = new Set(field.enemies.map((e) => e.id));
  field.deploy(true);
  assert.equal(field.enemies.length, count + field.reserves.length);
  // 19명인 설원에서는 정수 트리오로 20~30%를 만들 수 없다. 가장 가까운 세 명 단위와 장별 비율을 함께 확인한다.
  assert.equal(
    field.reserves.length,
    3 * Math.round(count / 12),
    '증원 ' + field.reserves.length + '/' + count,
  );
  const total = added.get(stage) ?? { regular: 0, extra: 0 };
  total.regular += count;
  total.extra += field.reserves.length;
  added.set(stage, total);
  for (const enemy of field.reserves) {
    assert(!ids.has(enemy.id));
    ids.add(enemy.id);
    const { site } = enemy.spawn;
    assert((site.kind === 'arena' || site.kind === 'branch') && site !== spawns[0]!.site);
    assert.equal(
      field.reserves.filter(
        (e) => e.spawn.group === enemy.spawn.group && e.polarity === enemy.polarity,
      ).length,
      3,
    );
    assert(field.canStand(enemy.x, enemy.z), '증원 위치 ' + site.name + ' ' + enemy.id);
    assert(!field.traversal.section(enemy));
    assert(Math.hypot(enemy.x - site.x, enemy.z - site.z) < site.flatRadius);
  }
  field.deploy(false);
  assert.equal(field.enemies.length, count);
  assert(field.reserves.every((e) => e.hp === 0));
  assert.equal(field.traversal.sections.length, stage === 6 ? 7 : stage === 7 ? 1 : 0);
  for (const c of field.traversal.sections) {
    assert(feasible(c.stones), c.name);
    for (const stone of c.stones) {
      for (const tick of [0, 60, 180]) {
        const p = stoneAt(c, stone, tick);
        assert.equal(field.traversal.section(p), c);
        world.ground = p.y;
        world.tick = tick;
        if (stone.kind === 'white' || stone.kind === 'black') world.fighter.polarity = stone.kind;
        assert.equal(field.traversal.surface(world, p), p.y);
      }
    }
    const { y, vent } = ruin(c);
    world.ground = y;
    assert.equal(field.traversal.surface(world, vent), y);
  }
  for (const site of graph.sites) {
    if (site.kind === 'branch' || site.kind === 'arena') {
      const pack = spawns.filter((s) => s.site === site);
      assert(pack.length > 0);
      for (const color of ['white', 'black'])
        assert.equal(pack.filter((s) => s.polarity === color).length % 3, 0);
    }
  }
  for (const route of graph.routes) {
    for (let i = 0; i <= 150; i++) {
      const { x, z } = onRoute(route, i / 150);
      const c = field.traversal.section({ x, z });
      if (c) {
        if (!field.traversal.gap({ x, z })) assert(field.canStand(x, z));
        else {
          world.ground = ruin(c).y;
          assert.equal(field.traversal.surface(world, { x, z }), ruin(c).y);
        }
        continue;
      }
      assert(field.canStand(x, z), route.from.name + ' → ' + route.to.name);
      const h = field.terrain.getTerrainHeight(x, z);
      if (stage === 1) assert.equal(h, 0);
      assert(Number.isFinite(h));
      if (stage === 4 && x >= 39 && x <= 81) {
        world.fighter.polarity = x > 62 ? 'black' : 'white';
      }
      const surface = field.traversal.surface(world, { x, z });
      if (field.rift?.support({ x, z })) assert(Math.abs(h - surface) < 1e-6);
      else assert.equal(surface, h);
    }
  }
  // 가로 단면 전체에서 열린 지면으로 문을 돌아갈 수 없는지 검사한다.
  if (stage === 7) {
    for (const p of mirror) assert(field.canStand(p.x, p.z));
    for (let x = -5.25; x <= 5.25; x += 0.25) {
      world.x = x;
      world.z = sealZ - 0.4;
      field.move(world, x, sealZ + 0.1);
      assert.equal(world.z, sealZ + 0.1);
    }
    world.campaign!.update({ mirror: true });
  }
  const gate = field.monolith.arena;
  const before = gate.z - gate.flatRadius + 1.05;
  for (let x = field.terrain.minX; x <= field.terrain.maxX; x += 0.25) {
    // 나선의 반대편에 있는 상층 길은 이 문의 단면이 아니다.
    if (stage === 6 && Math.abs(x - gate.x) > gate.flatRadius) continue;
    if (!field.canStand(x, before - 0.1)) continue;
    world.x = x;
    world.z = before - 0.1;
    field.move(world, x, before);
    assert.equal(world.z, before);
  }
  let raw: string | null = null;
  const storage = () => ({
    getItem: () => raw,
    setItem: (_: string, s: string) => {
      raw = s;
    },
  });
  const save = new GameSave(storage);
  for (const stone of field.stones) {
    const record = {
      ...start,
      ...(stage === 7 ? { mirror: true } : {}),
      ...(stage === 4 ? { seals } : {}),
      bosses: { monolith: true, eclipse: false },
      checkpoint: stone.kind,
      activated: field.stones.map((s) => s.kind),
    };
    assert(save.write(record));
    assert.deepEqual(new GameSave(storage).read(), record);
    world.campaign!.update(record);
    world.campaign!.place(world);
    assert(field.canStand(world.x, world.z));
  }
  return budget;
}

const minimum = new Map<Chapter, { gross: number; crystals: number }>();
for (let seed = 0; seed < 1000; seed++) {
  const income = new Income();
  for (const stage of [1, 2, 3, 4, 5, 6, 7] as const) {
    try {
      const budget = verify(seed, stage, income);
      const low = minimum.get(stage) ?? budget;
      minimum.set(stage, {
        gross: Math.min(low.gross, budget.gross),
        crystals: Math.min(low.crystals, budget.crystals),
      });
    } catch (cause) {
      throw Error(stage + '장 시드 ' + seed, { cause });
    }
  }
}
for (const [stage, { regular, extra }] of added) {
  assert(extra >= regular * 0.2 && extra <= regular * 0.3);
  console.log(
    stage +
      '장 어려움 증원 ' +
      extra +
      ' / ' +
      regular +
      ' (' +
      ((100 * extra) / regular).toFixed(1) +
      '%)',
  );
}
for (const [chapter, { gross, crystals }] of minimum)
  console.log(
    chapter + '장 문 앞까지 누적 최솟값 · 기본 울림 ' + gross + ' · 확정 결정 ' + crystals,
  );
console.log('시드 0~999 · 지형 연결, 관문, 양색 트리오, 본선 성장과 검 +10, 비석 저장과 복귀 확인');
