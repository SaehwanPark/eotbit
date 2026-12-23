import { expect, it } from 'vitest';
import { onRoute } from '../../domain/world/graph';
import { control, Controls } from '../../simulation/controls';
import { World, type GameEvent } from '../../simulation/worldRuntime';

function fieldRoom(seed: number) {
  const events: GameEvent[] = [];
  const world = new World(seed, (e) => events.push(e), 'field');
  const field = world.field!;
  const input = new Controls();
  const run = (steps = 1) => {
    for (let j = 0; j < steps; j++) world.advance(input);
  };
  return { world, field, events, input, run };
}

it('첫 비석 옆은 측면으로 대시하고 달려도 절벽 밖으로 빠지지 않는다', () => {
  for (const seed of [0, 12, 2026, 0xffffffff]) {
    const { world, field, input, run } = fieldRoom(seed);
    input.set(control.right, true);
    input.set(control.dodge, true);
    run(200);
    expect(field.canStand(world.x, world.z)).toBe(true);
    expect(world.x).toBeGreaterThan(4);
    expect(world.x).toBeLessThan(12);
    expect(world.ground).toBe(field.terrain.getTerrainHeight(world.x, world.z));
  }
});

it('높은 지면의 정지 탄이 검사에게 닿고 땅 아래 탄은 소멸한다', () => {
  const { world, field, run } = fieldRoom(2026);
  const path = field.layout.graph.routes.find((r) => r.to.kind === 'branch')!;
  const point = onRoute(path, 0.65);
  world.x = point.x;
  world.z = point.z;
  world.ground = field.terrain.getTerrainHeight(world.x, world.z);
  expect(world.ground).toBeGreaterThan(1.1);
  const pool = world.barrage.shots;
  pool.spawn('white', world.x, 1.1, world.z, 0, 0, 0);
  run();
  expect(pool.count).toBe(0);
  expect(world.fighter.hp).toBe(100);
  pool.spawn('black', world.x, world.ground + 1.1, world.z, 0, 0, 0);
  run();
  expect(world.fighter.hp).toBe(80);
});

it('목표가 범위 밖에 있으면 록온하지 않고 처치한 적은 훈련장 부활 규칙에서 제외한다', () => {
  const { world, field, input, run } = fieldRoom(2026);
  input.set(control.lock, true);
  run();
  expect(world.locked).toBeNull();
  const enemy = field.enemies[0]!;
  enemy.hurt(enemy.maxHp, world.tick);
  run(260);
  expect(enemy.hp).toBe(0);
  world.fighter.hp = 0;
  input.set(control.restart, true);
  run();
  expect(enemy.hp).toBe(enemy.maxHp);
  expect(enemy.x).toBe(enemy.spawn.x);
  expect(enemy.z).toBe(enemy.spawn.z);
});

it('곁길 엘리트가 조준 중 추격 한계를 벗어나면 빔을 끄고 제자리로 복귀한다', () => {
  const { field, world, run, events } = fieldRoom(2026);
  const elite = field.enemies.find((e) => e.spawn.role === 'elite')!;
  const site = elite.spawn.site;
  world.x = site.x;
  world.z = site.z;
  world.ground = site.elevation;
  for (let j = 0; j < 180 && elite.mode !== 'beam'; j++) run();
  expect(elite.mode).toBe('beam');
  expect(world.barrage.beams.some((beam) => beam.active)).toBe(true);
  world.x = 0;
  world.z = 5;
  world.ground = 0;
  run(160);
  expect(world.barrage.beams.every((beam) => !beam.active)).toBe(true);
  expect(events).toContainEqual(expect.objectContaining({ type: 'LEASH', target: elite.id }));
  expect(elite.mode).toBe('idle');
  expect([elite.x, elite.z]).toEqual([elite.spawn.x, elite.spawn.z]);
});

it('세 트리오 이상인 구역에서 보행 적과 돌격병의 공격 시작을 분산한다', () => {
  const { field, world, events, run } = fieldRoom(2026);
  const site = field.layout.graph.sites.find(
    (s) => field.enemies.filter((e) => e.spawn.site === s).length === 12,
  )!;
  world.x = site.x;
  world.z = site.z;
  world.ground = site.elevation;
  world.fighter.hp = 10000;
  run(675);
  const starts = events.filter(
    (e) =>
      e.type === 'WINDUP' ||
      e.type === 'VOLLEY' ||
      e.type === 'BEAM_WARNING' ||
      e.type === 'CHARGE_WARNING',
  );
  expect(starts.length).toBeGreaterThanOrEqual(12);
  for (let i = 1; i < starts.length; i++)
    expect(starts[i]!.tick - starts[i - 1]!.tick).toBeGreaterThanOrEqual(45);
  expect(starts.some((e) => e.type === 'CHARGE_WARNING')).toBe(true);
  expect(starts.some((e) => e.type === 'WINDUP')).toBe(true);
});

it('첫 트리오의 두 사수는 큰 무리의 공격 간격에 묶이지 않는다', () => {
  const { field, world, events, run } = fieldRoom(2026);
  const site = field.layout.graph.main[1]!;
  world.x = site.x;
  world.z = site.z;
  world.ground = site.elevation;
  run(120);
  const shots = events.filter((e) => e.type === 'VOLLEY');
  expect(shots).toHaveLength(2);
  expect(shots[1]!.tick - shots[0]!.tick).toBeLessThan(36);
});

it('인식 경계 밖의 순찰과 휴식 후 같은 입력이 일치하고 석단 사수는 남는다', () => {
  const { world, field, events, run } = fieldRoom(2026);
  const site = field.layout.graph.main[1]!;
  const observe = () => {
    world.x = site.x;
    world.z = site.z + site.flatRadius + 3.1;
    world.ground = field.terrain.getTerrainHeight(world.x, world.z);
    run(130);
    const positions = field.enemies.slice(0, 3).map((e) => [e.x - e.spawn.x, e.z - e.spawn.z]);
    expect(positions[0]).not.toEqual(positions[2]);
    expect(events.some((e) => e.type === 'AGGRO')).toBe(false);
    const { archer, y } = field.traversal.terraces[0]!;
    expect([archer.x, archer.z, archer.ground]).toEqual([archer.spawn.x, archer.spawn.z, y]);
    return positions;
  };
  const before = observe();
  world.respawn();
  expect(observe()).toEqual(before);
});

it('전투장 순찰 중에는 마주 오는 검병과 공명수가 겹치지 않는다', () => {
  const { world, field } = fieldRoom(2026);
  const arena = field.layout.graph.sites[6]!;
  const pack = field.enemies.filter((e) => e.spawn.site === arena);
  world.x = arena.x + 28;
  world.z = arena.z;
  let closest = Infinity;
  for (let i = 0; i < 1000; i++) {
    world.tick++;
    for (const enemy of pack) enemy.think(world, field);
    for (const a of pack)
      for (const b of pack)
        if (a.id < b.id) {
          closest = Math.min(closest, Math.hypot(a.x - b.x, a.z - b.z));
        }
  }
  expect(closest).toBeGreaterThanOrEqual(1.45);
  expect(pack.every((e) => e.mode === 'idle')).toBe(true);
});

it('통로 적은 양쪽에서 착지한 뒤에만 발견하고 다음 구역 전에 복귀한다', () => {
  const { world, field, events } = fieldRoom(2026);
  expect(new Set(field.posts.map((p) => p.site.route)).size).toBe(7);
  for (const post of field.posts) {
    const enemy = field.enemies.find((e) => e.spawn === post)!;
    const { route, flatRadius } = post.site;
    const angle = Math.atan2(route.to.x - route.from.x, route.to.z - route.from.z);
    for (const sign of [-1, 1]) {
      const approach = (d: number) => {
        world.x = post.x + sign * d * Math.sin(angle);
        world.z = post.z + sign * d * Math.cos(angle);
        world.ground = field.terrain.getTerrainHeight(world.x, world.z);
        world.tick++;
        enemy.think(world, field);
      };
      world.fighter.airborne = true;
      approach(flatRadius - 2);
      expect(enemy.mode).toBe('idle');
      world.fighter.airborne = false;
      approach(flatRadius - 2);
      expect(enemy.mode).toBe('pursue');
      for (let t = 0; t < 170; t++) approach(flatRadius + 1);
      expect(enemy.mode).toBe('idle');
      expect(events).toContainEqual(expect.objectContaining({ type: 'HOME', target: enemy.id }));
    }
  }
});

it('메아리벼랑에서 날아오던 탄과 지면파는 바람 절터 입구 고정석까지 따라오지 않는다', () => {
  const { world, field, run } = fieldRoom(2026);
  const section = field.traversal.sections.find((c) => c.route.to.id === 7)!;
  const stone = section.stones[0]!;
  Object.assign(world, { x: stone.x, z: stone.z, ground: stone.y });
  const gunner = field.enemies.find(
    (e) => e.spawn.site === section.route.from && e.spawn.role === 'gunner',
  )!;
  gunner.mode = 'pursue';
  world.barrage.shots.spawn('white', stone.x, stone.y + 1.1, stone.z, 0, 0, 0);
  world.barrage.shock(world, gunner.x, gunner.z, 'white');
  run();
  expect(field.traversal.active).toBe(section);
  expect(gunner.mode).not.toBe('pursue');
  expect(world.barrage.shots.count).toBe(0);
  expect(world.barrage.waves).toHaveLength(0);
  expect(world.fighter.hp).toBe(100);
});

it('바람길을 지나치면 안개너울 통로의 공명수가 발견하기 전에 첫 무리가 돌아선다', () => {
  const { world, field, events, run } = fieldRoom(2026);
  const post = field.posts.find((p) => p.site.route.to.id === 2)!;
  const { from } = post.site.route;
  world.x = from.x;
  world.z = from.z;
  world.ground = from.elevation;
  run();
  expect(events.some((e) => e.type === 'AGGRO')).toBe(true);
  const length = Math.hypot(post.x - from.x, post.z - from.z);
  for (let d = 0; d < length; d += 0.13) {
    world.x = from.x + ((post.x - from.x) * d) / length;
    world.z = from.z + ((post.z - from.z) * d) / length;
    world.ground = field.terrain.getTerrainHeight(world.x, world.z);
    run();
  }
  const release = events.find((e) => e.type === 'LEASH' && e.target === 11);
  const discover = events.find((e) => e.type === 'AGGRO' && e.target === post.id);
  expect(release!.tick).toBeLessThan(discover!.tick);
});
