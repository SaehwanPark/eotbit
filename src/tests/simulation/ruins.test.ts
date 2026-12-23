import { expect, it } from 'vitest';
import { ruinsScene } from '../../app/playScenes';
import { World, type GameEvent } from '../../simulation/worldRuntime';
import { Controls, control } from '../../simulation/controls';
import { coordinates, offset } from '../../domain/world/crossings';
import { plungePoise } from '../../domain/combat/constants';

function setup() {
  const events: GameEvent[] = [];
  const w = new World(2026, (e) => events.push(e), 'field');
  const { blade, t } = ruinsScene(w);
  const input = new Controls();
  function run(n = 1) {
    for (let j = 0; j < n; j++) w.advance(input);
  }
  return { w, path: w.field!.traversal, blade, t, input, run, events };
}

it.each(['deck', 'wall', 'open'])(
  '사수와 검사 사이 %s 사선을 탄·빔·표적·유도탄에 함께 적용한다',
  (kind) => {
    const { w, t, blade, input, run, path, events } = setup();
    blade.hp = 0;
    if (kind === 'deck') Object.assign(w, offset(t, -0.7, 0));
    if (kind === 'wall') Object.assign(w, offset(t, -6, -3.8));
    const visible = kind === 'open';
    expect(path.clear(w, t.archer)).toBe(visible);
    const angle = Math.atan2(w.x - t.x, t.z - w.z);
    w.yaw = angle + Math.PI;
    w.view.update(w, true);
    const beam = w.barrage.beams[0]!;
    beam.aim(w, t.x, t.z, angle, 'black', 18, t.y);
    t.archer.attack(w, angle);
    input.set(control.lock, true);
    run(2);
    expect(w.locked === t.archer).toBe(visible);
    run(85);
    expect(w.fighter.hp < 100).toBe(visible);
    if (visible) expect(events.some((e) => 'source' in e && e.source === 'beam')).toBe(true);
    w.fighter.gauge = 100;
    input.set(control.ranged, true);
    run(60);
    expect(t.archer.hp === 0).toBe(visible);
  },
);

it.each([4, 12.4])('석벽 옆에 열린 사선으로 체력 %f인 사수에게 예약한 탄이 닿는다', (hp) => {
  const { w, t, blade, input, run, path, events } = setup();
  blade.hp = 0;
  t.archer.hp = hp;
  Object.assign(w, offset(t, -6.1, -2.9));
  w.yaw = w.facing = Math.atan2(t.x - w.x, w.z - t.z);
  w.view.update(w, true);
  expect(path.clear(w, t.archer)).toBe(true);
  input.set(control.lock, true);
  run(2);
  expect(w.locked).toBe(t.archer);
  w.fighter.gauge = 24;
  input.set(control.ranged, true);
  run(60);
  expect(events.some((e) => e.type === 'HOMING_HIT')).toBe(true);
  expect(t.archer.hp).toBe(0);
});

it('아래층에서 근접 해방이 상판의 적을 뚫지 않는다', () => {
  const { w, t, blade, input, run } = setup();
  blade.hp = 0;
  Object.assign(w, offset(t, -1, 0));
  w.fighter.gauge = 100;
  input.set(control.melee, true);
  run(40);
  expect(t.archer.hp).toBe(t.archer.maxHp);
});

it('상판에 선 검사를 검병이 바깥쪽 경사로를 통해 추적한다', () => {
  const { w, blade, t, run } = setup();
  t.archer.hp = 0;
  Object.assign(w, { x: t.x, z: t.z, ground: t.y });
  let ramp = false;
  for (let j = 0; j < 310; j++) {
    const before = blade.ground;
    run();
    const { along, side } = coordinates(t, blade);
    if (along > 3 && along < 5 && Math.abs(side) < 1.5 && blade.ground > 30.5) ramp = true;
    expect(Math.abs(blade.ground - before)).toBeLessThan(0.26);
  }
  expect(ramp).toBe(true);
  expect(blade.ground).toBeCloseTo(t.y);
});

it.each([true, false])('같은 층 도약 여부와 상판 차단을 구별한다 (상판 %s)', (deck) => {
  const { w, t, blade, input, run, events } = setup();
  t.archer.hp = 0;
  Object.assign(w, offset(t, deck ? 0 : -6, 0), { ground: deck ? t.y : t.y - 3.15 });
  Object.assign(blade, offset(t, deck ? -4 : -10, 0));
  blade.warnCharge(w, w.yaw);
  run(26);
  if (!deck) input.set(control.jump, true);
  run(32);
  expect(events.some((e) => e.type === 'HIT' && e.source === 'charge')).toBe(!deck);
});

it.each([
  [0, 18],
  [1.5, 18],
  [2.5, 24],
  [3.5, 30],
  [30, 30],
])('낙하 %fm에서 기본 강인도 피해 %i', (drop, damage) => {
  expect(plungePoise(drop!)).toBe(damage);
});

it('단절된 하층 석판의 검사를 향해 검병이 허공을 걷지 않는다', () => {
  const { w, run, path, blade } = setup();
  const field = w.field!;
  blade.hp = 0;
  const guard = field.enemies.find((e) => e.spawn.site.id === 6 && e.spawn.role === 'blade')!;
  guard.reset();
  Object.assign(w, { x: path.shelf.x, z: path.shelf.z, ground: path.shelf.y });
  Object.assign(guard, { x: w.x + 6, z: w.z });
  for (let i = 0; i < 180; i++) {
    run();
    expect(field.terrain.walkable(guard.x, guard.z)).toBe(true);
    expect(guard.ground - w.ground).toBeGreaterThan(3);
  }
  expect(w.fighter.hp).toBe(100);
});

it('석벽이 검병과 검사를 가르면 가까이 있어도 참격은 닿지 않는다', () => {
  const { w, t, blade, run, input } = setup();
  t.archer.hp = 0;
  Object.assign(w, offset(t, -4.8, -3.8));
  Object.assign(blade, offset(t, -2.4, -3.8));
  w.fighter.gauge = 100;
  input.set(control.melee, true);
  run(32);
  expect(blade.hp).toBe(blade.maxHp);
});
