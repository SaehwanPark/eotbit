import { expect, it } from 'vitest';
import { World, type GameEvent } from '../../simulation/worldRuntime';
import { control, Controls } from '../../simulation/controls';

function arena() {
  const events: GameEvent[] = [];
  const world = new World(2026, (e) => events.push(e), 'field'),
    field = world.field!;
  const input = new Controls();
  function run(n: number) {
    for (let i = 0; i < n; i++) world.advance(input);
  }
  return { world, field, events, input, run };
}

it('중량별 세 변위와 대시당 한 번 밀기를 확인한다', () => {
  const { world, field } = arena();
  const table = { light: [0.3, 0.8, 1.5], medium: [0.15, 0.5, 0.7], heavy: [0, 0.12, 0] } as const;
  for (const weight of ['light', 'medium', 'heavy'] as const) {
    const e = field.enemies.find((e) => e.weight === weight)!;
    for (const [i, kind] of (['swing', 'jump', 'dash'] as const).entries()) {
      e.x = 0;
      e.z = field.layout.graph.main[1]!.z;
      e.ground = field.layout.graph.main[1]!.elevation;
      e.push(world, kind, Math.PI / 2);
      if (kind === 'dash') e.push(world, kind, Math.PI / 2);
      expect(e.x).toBeCloseTo(table[weight][i]!);
    }
  }
});
it('돌진에 대시가 먼저 닿아 낙사하면 세 번째 처치와 보상을 한 번만 기록한다', () => {
  const { world, field, input, run, events } = arena();
  const e = field.enemies.find((e) => e.spawn.role === 'blade')!;
  const site = field.layout.graph.main[1]!;
  field.current = site;
  for (const other of field.enemies) if (other !== e) other.hp = 0;
  let found = false;
  for (let i = 0; i < 60; i++) {
    const angle = (i * Math.PI) / 30;
    const x = site.x + Math.sin(angle) * (site.flatRadius + 0.7),
      z = site.z - Math.cos(angle) * (site.flatRadius + 0.7);
    const px = x - Math.sin(angle) * 1.6,
      pz = z + Math.cos(angle) * 1.6;
    if (
      !field.canStand(x, z) ||
      !field.canStand(px, pz) ||
      field.terrain.walkable(x + Math.sin(angle) * 1.5, z - Math.cos(angle) * 1.5)
    )
      continue;
    e.x = x;
    e.z = z;
    e.ground = field.terrain.getTerrainHeight(x, z);
    world.x = px;
    world.z = pz;
    world.yaw = angle;
    world.ground = field.terrain.getTerrainHeight(px, pz);
    found = true;
    break;
  }
  expect(found).toBe(true);
  e.mode = 'rush';
  e.angle = world.yaw + Math.PI;
  world.rewards.combo = { count: 2, polarity: e.polarity };
  input.set(control.dodge, true);
  run(10);
  expect(e.hp).toBe(0);
  expect(events.filter((e) => e.type === 'COMBO_3_COMPLETED')).toHaveLength(1);
  expect(events.filter((e) => e.type === 'DEFEATED')).toHaveLength(1);
  expect(world.rewards.heals).toBe(1);
  expect(world.campaign!.data.build.crystals[e.polarity]).toBe(1);
  expect(world.rewards.resonance).toBe(242);
});

it.each(['ranged', 'jump'])('석단 사수를 %s 반격으로 처치한다', (kind) => {
  const { world, field, input, run, events } = arena();
  const t = field.traversal.terraces[0]!;
  const enemy = t.archer;
  for (const other of field.enemies) if (other !== enemy) other.hp = 0;
  const distance = kind === 'ranged' ? 7 : 3.75;
  world.x = t.x - t.ux * distance;
  world.z = t.z - t.uz * distance;
  world.yaw = Math.atan2(t.ux, -t.uz);
  world.ground = t.y - 3.15;
  world.locked = enemy;
  world.fighter.polarity = enemy.polarity === 'black' ? 'white' : 'black';
  run(12);
  if (kind === 'ranged') {
    world.fighter.gauge = 50;
    input.set(control.ranged, true);
    run(60);
    expect(events.some((e) => e.type === 'HOMING_HIT')).toBe(true);
  } else {
    input.set(control.forward, true);
    input.set(control.jump, true);
    run(34);
    input.set(control.forward, false);
    input.set(control.attack, true);
    run(26);
    expect(events.some((e) => e.type === 'MELEE_HIT' && e.damage === 56)).toBe(true);
    expect(world.ground).toBeCloseTo(t.y);
  }
  expect(enemy.hp).toBe(0);
});

it('검병은 횡베기, 공명수는 지면파 뒤에 패링할 수 있는 돌격을 쓴다', () => {
  for (const role of ['blade', 'beast']) {
    const { world, field, input, run, events } = arena();
    const e = field.enemies.find((e) => e.spawn.role === role)!;
    for (const other of field.enemies) if (other !== e) other.hp = 0;
    const site = e.spawn.site;
    world.x = e.x = site.x;
    world.z = site.z + 2;
    e.z = site.z;
    world.ground = e.ground = site.elevation;
    e.attack(world, Math.PI);
    run(45);
    expect(
      events.some((event) =>
        role === 'blade'
          ? event.type === 'HIT' && event.source === 'slash'
          : event.type === 'SHOCKWAVE',
      ),
    ).toBe(true);
    e.attack(world, Math.PI);
    run(34);
    input.set(control.guard, true);
    run(8);
    expect(events.some((event) => event.type === 'ENEMY_PARRIED')).toBe(true);
  }
});
