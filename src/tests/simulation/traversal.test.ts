import { expect, it } from 'vitest';
import { offset, stoneAt, type Stone } from '../../domain/world/crossings';
import { highlandJourney } from '../../domain/progression/journey';
import { World, type GameEvent } from '../../simulation/worldRuntime';
import { control, Controls } from '../../simulation/controls';
import { supports } from '../../simulation/field/traversal';
import { GameSave } from '../../shell/storage/gameSave';

function scene() {
  const events: GameEvent[] = [];
  const world = new World(2026, (e) => events.push(e), 'field');
  const field = world.field!,
    path = field.traversal,
    input = new Controls();
  const advance = (n = 1) => {
    for (let i = 0; i < n; i++) world.advance(input);
  };
  function stand(s: Stone) {
    world.x = s.x;
    world.z = s.z;
    world.ground = s.y;
    path.advance(world);
  }
  return { world, path, input, events, advance, stand, field };
}

it.each([7, 8])('걸어 나온 지 %i틱에 한 번만 도약을 시도한다', (gap) => {
  const { world, path, input, advance, stand } = scene();
  const c = path.sections[0]!;
  stand(c.stones[0]!);
  Object.assign(world, offset(c, -c.extent + 1.72, 0));
  advance(gap);
  input.set(control.jump, true);
  advance();
  expect(world.fighter.launched).toBe(gap === 7);
  input.set(control.jump, false);
  advance();
  input.set(control.jump, true);
  advance();
  expect(world.fighter.launched).toBe(false);
});
it.each([-1, 1])('돌계단은 방향 %i에서도 W와 점프만으로 건넌다', (direction) => {
  const { world, path, input, advance, stand, events } = scene();
  const section = path.sections.find((s) => s.kind === 'steps')!;
  const stones = direction > 0 ? section.stones : [...section.stones].reverse();
  stand(stones[0]!);
  for (const s of stones.slice(1)) {
    const distance = () => Math.hypot(s.x - world.x, s.z - world.z);
    expect(distance()).toBeGreaterThan(4.5);
    world.yaw = Math.atan2(s.x - world.x, world.z - s.z);
    advance(15);
    expect(world.view.contains(s.x, s.y, s.z)).toBe(true);
    input.set(control.forward, true);
    input.set(control.jump, true);
    advance();
    input.set(control.jump, false);
    for (let tick = 0; tick < 80 && world.fighter.airborne; tick++) {
      if (distance() < 0.34) input.set(control.forward, false);
      advance();
    }
    input.set(control.forward, false);
    expect(path.standing?.stone).toBe(s);
  }
  expect(events.some((e) => e.type === 'RETRY')).toBe(false);
});

it.each([1, 9, 100])('필수 추락은 체력 %i에서 최대 15만 잃고 전투와 잔향을 보존한다', (hp) => {
  const { world, path, field, advance, stand, events } = scene();
  const c = path.sections[0]!;
  const entry = c.stones[0]!;
  stand(entry);
  world.fighter.hp = hp;
  field.enemies[0]!.hp = 0;
  world.campaign!.update({ echo: { x: 0, z: 0, amount: 40 } });
  Object.assign(world, offset(c, 0, 3.7));
  advance(46);
  expect(world.fighter.hp).toBe(Math.max(1, hp - 15));
  expect(events.filter((e) => e.type === 'RETRY')).toHaveLength(1);
  expect(world.x).toBe(entry.x);
  expect(field.enemies[0]!.hp).toBe(0);
  expect(world.campaign!.data.echo?.amount).toBe(40);
});
it('공명판은 일치할 때만 지지하고 이탈 후 입구로 돌아와 한 번만 보상한다', () => {
  const { world, path, stand, input, advance, events } = scene();
  const c = path.sections.find((s) => s.kind === 'resonance')!;
  const [entry, white] = c.stones;
  stand(entry!);
  stand(white!);
  input.set(control.switch, true);
  advance();
  expect(world.fighter.airborne).toBe(true);
  input.set(control.jump, true);
  advance();
  expect(world.fighter.launched).toBe(false);
  advance(43);
  expect(world.x).toBe(entry!.x);
  expect(world.fighter.hp).toBe(100);
  for (let round = 0; round < 2; round++)
    for (const s of c.stones) {
      world.fighter.polarity = s.kind === 'black' ? 'black' : 'white';
      stand(s);
    }
  expect(events.filter((e) => e.type === 'CORRIDOR_REWARD')).toHaveLength(1);
  const saved = world.campaign!.snapshot();
  expect(saved.resonance).toBe(500);
  const restored = new World(2026, () => {}, 'field', saved);
  expect(restored.campaign!.data.corridorClaimed).toBe(true);
  expect(restored.rewards.resonance).toBe(500);
});
it.each([
  { tick: 0, gap: 0.003, lands: true },
  { tick: 0, gap: -0.003, lands: false },
  { tick: 120, gap: -0.006, lands: false },
])(
  '승강석의 직전 높이와 발의 간격 $gap m에서 착지 여부는 $lands (시작 $tick 틱)',
  ({ tick, gap, lands }) => {
    const { world, path, advance } = scene();
    const c = path.sections.find((c) => c.kind === 'floating')!;
    const lift = c.stones.find((s) => s.kind === 'lift')!;
    const before = stoneAt(c, lift, tick);
    Object.assign(world, { x: before.x, z: before.z, ground: before.y + gap, tick });
    world.fighter.airborne = true;
    advance();
    expect(world.fighter.airborne).toBe(!lands);
    if (lands) {
      expect(path.standing?.stone).toBe(lift);
      expect(world.ground).toBeCloseTo(stoneAt(c, lift, tick + 1).y, 7);
    }
  },
);

it('이동석 끝점에서 방향을 바꾸고 이탈과 재탑승 후에도 고정석을 복귀점으로 쓴다', () => {
  const { world, path, stand, advance } = scene();
  const c = path.sections.find((c) => c.kind === 'floating')!;
  for (const s of c.stones.filter((s) => s.kind === 'ferry' || s.kind === 'lift')) {
    const fixed = c.stones[0]!;
    stand(fixed);
    const start = stoneAt(c, s, world.tick);
    stand(start);
    for (const delta of [60, 1, 119, 60]) {
      advance(delta);
      const target = stoneAt(c, s, world.tick);
      expect(world.x).toBeCloseTo(target.x);
      expect(world.z).toBeCloseTo(target.z);
      expect(world.ground).toBeCloseTo(target.y);
      expect(path.safe.x).toBe(fixed.x);
    }
    stand(fixed);
    advance(5);
    stand(stoneAt(c, s, world.tick));
    advance();
    expect(path.standing?.stone).toBe(s);
  }
});
it('붕괴석은 예고 뒤에 무너지고 재시도 또는 180틱 뒤 복구된다', () => {
  const { world, path, stand, advance } = scene();
  const c = path.sections.find((c) => c.kind === 'fragile')!;
  const stone = c.stones[1]!;
  stand(c.stones[0]!);
  stand(stone);
  advance(64);
  expect(world.fighter.airborne).toBe(false);
  advance();
  expect(world.fighter.airborne).toBe(true);
  expect(supports(stone, 'white', 244)).toBe(false);
  expect(supports(stone, 'white', 245)).toBe(true);
  advance(45);
  expect(path.broken.has(stone)).toBe(false);
  expect(world.fighter.hp).toBe(100);
});
it('이전 생성기의 협곡 위 잔향은 활성 비석 구역에 복원하고 장착과 성장 상태를 유지한다', () => {
  const { path } = scene();
  const c = path.sections[0]!;
  const data = {
    ...highlandJourney(2026),
    saveVersion: 1,
    archive: undefined,
    introSeen: undefined,
    completions: undefined,
    generatorVersion: 1,
    echo: { x: c.x, z: c.z, amount: 73 },
    corridorClaimed: undefined,
    clears: 1,
    build: { ...highlandJourney(2026).build, split: true, saber: 4 },
  };
  const store = new GameSave(() => ({ getItem: () => JSON.stringify(data), setItem: () => {} }));
  const saved = store.read()!;
  expect(saved.generatorVersion).toBe(5);
  const restored = new World(2026, () => {}, 'field', saved);
  expect(restored.campaign!.data.echo).toEqual({
    x: 0,
    z: 0,
    amount: 73,
  });
  expect(restored.fighter.build).toEqual(data.build);
});

it('협곡 사망 후 직전 지면의 잔향을 회수하고 다시 로드해도 지급은 한 번이다', () => {
  const { world, field, path, advance } = scene();
  field.current = field.layout.graph.main[1]!;
  const site = field.current;
  world.x = site.x - site.flatRadius;
  world.z = site.z;
  world.ground = site.elevation;
  world.rewards.resonance = 303;
  advance();
  const safe = { ...path.safe };
  world.x -= 3;
  advance(46);
  expect(world.fighter.hp).toBe(0);
  expect(world.campaign!.data.echo).toEqual({ x: safe.x, z: safe.z, amount: 303 });
  const again = new World(2026, () => {}, 'field', world.campaign!.snapshot());
  again.x = safe.x;
  again.z = safe.z;
  again.ground = safe.y;
  again.advance(new Controls());
  const reload = new World(2026, () => {}, 'field', again.campaign!.snapshot());
  expect(reload.campaign!.data.echo).toBeNull();
  expect(reload.rewards.resonance).toBe(303);
});

it('두 색 모두 기류를 타고 사수 석단까지 올라가고 아래쪽으로 실제 착지한다', () => {
  for (const color of ['white', 'black'] as const) {
    const { world, field, path, input, advance } = scene();
    const t = path.terraces[0]!;
    for (const e of field.enemies) e.hp = 0;
    world.fighter.polarity = color;
    Object.assign(world, t.wind);
    world.yaw = Math.atan2(t.ux, -t.uz);
    world.ground = t.y - 3.15;
    input.set(control.jump, true);
    input.set(control.forward, true);
    advance(37);
    input.set(control.forward, false);
    advance(24);
    expect(world.ground).toBeCloseTo(t.y);
    expect(world.fighter.airborne).toBe(false);
    input.set(control.back, true);
    advance(65);
    expect(world.fighter.airborne).toBe(false);
    expect(world.ground).toBeCloseTo(t.y - 3.15);
  }
});

it.each([0, 1])('흑색판을 지나기 전까지만 전환으로 착지한다 (지연 %i틱)', (delay) => {
  const { world, path, stand, advance, input } = scene();
  const c = path.sections.find((s) => s.kind === 'resonance')!;
  stand(c.stones[0]!);
  const s = c.stones[2]!;
  world.x = s.x;
  world.z = s.z;
  world.ground = s.y + 0.001;
  world.fighter.airborne = true;
  advance(delay);
  input.set(control.switch, true);
  advance();
  expect(world.fighter.polarity).toBe('black');
  expect(path.standing?.stone === s).toBe(delay === 0);
  advance(43);
  expect(world.x).toBe(delay === 0 ? s.x : c.stones[0]!.x);
  expect(world.fighter.hp).toBe(100);
});

it.each([0.15, 0.151])('발판 끝에서 %fm 밖에 내려오는 발은 15cm까지 보정한다', (margin) => {
  const { world, path, stand, advance } = scene();
  const c = path.sections[0]!;
  const s = c.stones[1]!;
  stand(c.stones[0]!);
  world.x = s.x + (s.half + margin) * c.ux;
  world.z = s.z + (s.half + margin) * c.uz;
  world.ground = s.y + 0.001;
  world.fighter.airborne = true;
  advance(2);
  expect(path.standing?.stone === s).toBe(margin <= 0.15);
  if (margin <= 0.15) expect(world.z).toBeCloseTo(s.z + s.half * c.uz);
});

it('사수의 경사로 위에서는 지면파와 발 높이가 일치하고 낭떠러지에는 파면이 없다', () => {
  const { world, field, path, advance } = scene();
  for (const enemy of field.enemies) enemy.hp = 0;
  const t = path.terraces[0]!;
  Object.assign(world, offset(t, 4.3, 0));
  world.ground = t.y - 1.575;
  advance();
  expect(path.surface(world, world)).toBeCloseTo(t.y - 1.575);
  expect(world.flight.floor).toBeCloseTo(path.surface(world, world));
  world.barrage.shock(world, world.x, world.z - 0.6, 'white');
  advance(4);
  expect(world.fighter.hp).toBe(86);
  const c = path.sections[0]!;
  expect(path.surface(world, offset(c, -1.8, 0))).toBe(-Infinity);
});

it('가드로 발판을 걸어 나가면 공중에서 방어가 풀린다', () => {
  const { world, path, stand, input, advance } = scene();
  const c = path.sections[0]!;
  stand(c.stones[0]!);
  input.set(control.guard, true);
  advance(2);
  expect(world.fighter.action.kind).toBe('GUARD');
  Object.assign(world, offset(c, -c.extent + 1.72, 0));
  advance(2);
  expect(world.fighter.airborne).toBe(true);
  expect(world.fighter.action.kind).toBe('LOCOMOTION');
});

it.each(['upper', 'lower'])('겹치는 다리의 %s 메아리는 저장한 층에서만 회수한다', (layer) => {
  const { world, path } = scene();
  const { x, z, y } = path.terraces[0]!;
  const upper = layer === 'upper';
  Object.assign(world, { x, z, ground: upper ? y : y - 3.15 });
  path.advance(world);
  expect(path.safe.y).toBeCloseTo(world.ground);
  world.rewards.resonance = 180;
  world.fighter.airborne = true;
  world.campaign!.fall(world);
  let raw: string | null = null;
  const save = new GameSave(() => ({
    getItem: () => raw,
    setItem: (_, value) => {
      raw = value;
    },
  }));
  expect(save.write(world.campaign!.snapshot())).toBe(true);
  const restored = new World(2026, () => {}, 'field', save.read()!);
  Object.assign(restored, { x, z, ground: upper ? y - 3.15 : y });
  restored.campaign!.collect(restored);
  expect(restored.rewards.resonance).toBe(0);
  restored.ground = world.ground;
  restored.campaign!.collect(restored);
  expect(restored.rewards.resonance).toBe(180);
});

it.each([0.2, -0.001])('상판에서 %fm 높이로 하강하면 발 아래 첫 층에서 멈춘다', (height) => {
  const { world, path } = scene();
  const { x, z, y } = path.terraces[0]!;
  Object.assign(world, { x, z, ground: y + height });
  world.fighter.airborne = true;
  for (let tick = 0; tick < 50 && world.fighter.airborne; tick++) path.advance(world);
  expect(world.ground).toBeCloseTo(height > 0 ? y : y - 3.15);
  expect(world.fighter.hp).toBe(100);
});

it('입구 오르막이 하강 중 발을 지나면 그 틱에 착지하고 계속 달린다', () => {
  const world = new World(0, () => {}, 'field');
  const input = new Controls();
  input.set(control.forward, true);
  for (let tick = 1; tick <= 224; tick++) {
    if (tick === 161) input.set(control.jump, true);
    world.advance(input);
    if (tick === 201) expect(world.fighter.airborne).toBe(true);
    if (tick >= 202) {
      expect(world.fighter.airborne).toBe(false);
      expect(world.ground).toBeCloseTo(world.field!.terrain.getTerrainHeight(world.x, world.z));
    }
  }
  expect(world.fighter.hp).toBe(100);
});
