import { expect, it } from 'vitest';
import { contactTicks } from '../../simulation/charge';
import { control, Controls } from '../../simulation/controls';
import { World } from '../../simulation/worldRuntime';
import { room } from './room';

it('돌격 선분이 처음 닿는 틱을 예측하고 빗나가는 경로는 제외한다', () => {
  const origin = { x: 0, z: 0 };
  expect(contactTicks({ x: 0, z: -1.45 }, origin, 0, 10)).toBe(10);
  expect(contactTicks({ x: 0, z: -7.5 }, origin, 0, 30)).toBe(45);
  expect(contactTicks({ x: 1.24, z: -5 }, origin, 0, 4)).toBe(Infinity);
  expect(contactTicks({ x: 0, z: 3 }, origin, 0, -2)).toBe(Infinity);
  expect(contactTicks({ x: 0, z: -2 }, origin, 0, -47, true)).toBe(Infinity);
  expect(contactTicks({ x: 0, z: -2 }, origin, 0, -105)).toBe(Infinity);
});
it.each([control.forward, control.left, control.right, control.back])(
  '같은 방향 %i의 재입력은 13틱까지 유효하며 유지하면 질주한다',
  (key) => {
    for (const gap of [13, 14]) {
      const { input, run, fighter, tap } = room(5);
      tap(key);
      run(gap);
      input.set(key, true);
      run();
      expect(fighter.action.kind).toBe(gap === 13 ? 'DODGE' : 'LOCOMOTION');
      run(27);
      expect(fighter.sprinting).toBe(gap === 13);
    }
  },
);
it('자동 반복과 더블탭 해제 상태를 구분하고 보조키로 질주한다', () => {
  const { input, run, fighter, tap } = room(5);
  input.doubleTap = false;
  tap(control.left);
  run();
  input.set(control.left, true);
  run();
  input.set(control.left, true);
  run();
  expect(fighter.action.kind).toBe('LOCOMOTION');
  input.set(control.modifier, true);
  run(28);
  expect(fighter.sprinting).toBe(true);
});
it('비전투 이륙은 무료이며 체공 중 전투가 시작돼도 공격만 과금한다', () => {
  const world = new World(2026, () => {}, 'field'),
    input = new Controls();
  world.fighter.stamina = 0;
  input.set(control.jump, true);
  world.advance(input);
  expect(world.fighter.airborne).toBe(true);
  world.fighter.stamina = 50;
  world.field!.enemies[0]!.mode = 'pursue';
  input.set(control.attack, true);
  world.advance(input);
  expect(world.fighter.stamina).toBe(36);
});
it.each([9, 10])('착지 %i틱 전 점프 예약은 9틱 이내만 한 번 실행한다', (gap) => {
  const { world, run, tap, events } = room();
  tap(control.jump);
  run(21);
  expect(world.ground).toBeCloseTo(1.5);
  tap(control.guard);
  tap(control.dodge);
  run(20 - gap);
  expect(world.fighter.action.kind).toBe('LOCOMOTION');
  tap(control.jump);
  run(gap + 1);
  expect(world.ground).toBe(0);
  run(45);
  expect(events.filter((e) => e.type === 'JUMP')).toHaveLength(gap === 9 ? 2 : 1);
});
it('공중 전환 후 내려치기는 한 번만 적중하고 착지 후 12틱을 기다린다', () => {
  const { world, run, tap, events, fighter } = room();
  tap(control.jump);
  run();
  tap(control.switch);
  run();
  tap(control.attack);
  run(30);
  expect(world.pattern.enemy.hp).toBe(180);
  expect(world.pattern.enemy.poise).toBe(82);
  tap(control.attack);
  run(10);
  expect(events.filter((e) => e.type === 'ATTACK_START')).toHaveLength(1);
  tap(control.guard);
  run();
  expect(fighter.action.kind).toBe('LOCOMOTION');
  run(10);
  tap(control.attack);
  run();
  expect(fighter.action.kind).toBe('ATTACK');
});
it.each([0, 6, 7])('착지 %i틱 전 내려치기는 첫 가격 기회가 없을 때만 거둔다', (gap) => {
  const { fighter, run, tap, input, events } = room(5);
  tap(control.jump);
  run(41 - gap);
  tap(control.attack);
  run(gap + 1);
  expect(fighter.interruptedPlungeAt).toBe(gap <= 6 ? 42 : -Infinity);
  expect(events.some((event) => event.type === 'MELEE_HIT')).toBe(false);
  expect(fighter.recoveringLanding).toBe(true);
  input.set(control.guard, true);
  run(11);
  expect(fighter.action.kind).toBe('LOCOMOTION');
  run();
  expect(fighter.action.kind).toBe('GUARD');
});

it('추락 후 고정석 복귀로 닫힌 준비 동작은 착지로 거두지 않는다', () => {
  const { fighter, run, tap } = room(5);
  tap(control.jump);
  run();
  tap(control.attack);
  run();
  fighter.land('retry');
  expect(fighter.recoveringLanding).toBe(true);
  expect(fighter.interruptedPlungeAt).toBe(-Infinity);
});

it('같은 지면파는 한 번만 판정하고 흡수·관통·무적·높이를 구별한다', () => {
  for (const key of ['perfect', 'pierce', 'dash', 'jump', 'late', 'early']) {
    const { world, input, tap, run, fighter, events } = room(5);
    if (key === 'early') {
      tap(control.jump);
      run(34);
    }
    if (key === 'jump') tap(control.jump);
    if (key === 'pierce') tap(control.switch);
    world.barrage.shock(world, 0, 2, 'white');
    run(5);
    if (key === 'perfect' || key === 'pierce') input.set(control.guard, true);
    if (key === 'dash') tap(control.dodge);
    run(5);
    if (key === 'late') tap(control.jump);
    run(15);
    expect(fighter.hp, key).toBeCloseTo(
      key === 'pierce' ? 92.3 : key === 'late' || key === 'early' ? 86 : 100,
    );
    expect(fighter.gauge).toBe(key === 'perfect' ? 32 : 0);
    expect(events.filter((e) => 'source' in e)).toHaveLength(key === 'jump' ? 0 : 1);
  }
});

it('입력한 자유 시점은 이륙부터 착지 후까지 유지하고 높이만 완만하게 따라간다', () => {
  const world = new World(0, () => {}, 'field');
  const input = new Controls();
  world.pitch = 0.19;
  world.view.update(world, true);
  const view = world.view;
  const start = view.y;
  input.set(control.jump, true);
  for (let t = 1; t <= 65; t++) {
    world.advance(input);
    const pitch = Math.atan2(
      view.y - view.focusY,
      Math.hypot(view.x - view.focusX, view.z - view.focusZ),
    );
    expect(pitch).toBeCloseTo(world.pitch, 6);
    if (t === 21) {
      expect(view.y - start).toBeGreaterThan(0);
      expect(view.y - start).toBeLessThan(0.65);
    }
  }
  expect(view.y).toBeCloseTo(start);
});

it('도약 후 무릎을 접고 착지 때 펴며 충격을 받는 중에도 막기는 즉시 시작한다', () => {
  const { world, run, tap, input, fighter } = room(5);
  tap(control.jump);
  run();
  expect(world.gait.push).toBeGreaterThan(0);
  run(20);
  const peak = world.gait.feet[1]!.lift;
  expect(peak).toBeGreaterThan(0.3);
  run(20);
  expect(world.gait.feet[1]!.lift).toBeLessThan(peak / 2);
  run();
  expect(fighter.airborne).toBe(false);
  input.set(control.guard, true);
  run();
  expect(fighter.action.kind).toBe('GUARD');
  expect(world.gait.landing).toBeGreaterThan(0);
  expect(world.gait.guardPose).toBe(1);
});

it('같은 표적을 고정하고 제자리 점프해도 시야각과 내려다보는 각도는 유지된다', () => {
  const ground = room(5),
    air = room(5);
  ground.tap(control.lock);
  air.tap(control.lock);
  air.tap(control.jump);
  for (let tick = 1; tick <= 42; tick++) {
    ground.run();
    air.run();
    const { view, locked } = air.world;
    expect(locked).not.toBeNull();
    expect(view.fov).toBeCloseTo(ground.world.view.fov);
    expect(view.y - view.focusY).toBeCloseTo(ground.world.view.y - ground.world.view.focusY);
  }
});
