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
  expect(world.pattern.enemy.hp).toBe(232);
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
    expect(fighter.gauge).toBe(key === 'perfect' ? 16 : 0);
    expect(events.filter((e) => 'source' in e)).toHaveLength(key === 'jump' ? 0 : 1);
  }
});
