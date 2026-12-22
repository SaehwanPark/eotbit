import { expect, it } from 'vitest';
import { Controls, control, type Control } from '../../simulation/controls';
import { World, type GameEvent } from '../../simulation/worldRuntime';

function room(z = 0) {
  const events: GameEvent[] = [];
  const world = new World(77, (e) => events.push(e));
  world.z = z;
  const input = new Controls();
  function tap(button: Control) {
    input.set(button, true);
    input.set(button, false);
  }
  function run(ticks = 1) {
    for (let i = 0; i < ticks; i++) world.advance(input);
  }
  return { world, events, tap, input, run, fighter: world.fighter };
}

it('1~3단 타격은 각 판정 구간에 대상당 한 번만 적중하고 4번째는 1단이다', () => {
  const { tap, run, events } = room();
  for (const ticks of [27, 26, 39, 11]) {
    tap(control.attack);
    run(ticks);
  }
  expect(events.filter((e) => e.type === 'MELEE_HIT').map((e) => [e.comboStep, e.damage])).toEqual([
    [1, 40],
    [2, 48],
    [3, 68],
    [1, 40],
  ]);
});

it('판정 중에 누른 전환은 첫 후딜 틱에 적용되며 회피보다 먼저 처리한다', () => {
  const { tap, run, fighter, events } = room();
  tap(control.attack);
  run(6);
  tap(control.switch);
  run(5);
  expect(fighter.polarity).toBe('white');
  expect(fighter.stamina).toBe(86);
  tap(control.dodge);
  run();
  expect(fighter.polarity).toBe('black');
  expect(fighter.stamina).toBe(98);
  expect(fighter.action.kind).toBe('LOCOMOTION');
  run();
  expect(fighter.action.kind).toBe('DODGE');
  expect(events.filter((e) => e.type === 'POLARITY_SWITCHED')).toHaveLength(1);
});

it('전환 쿨타임 18틱이 끝날 때 적중 창이 남아 있으면 대기한 전환을 적용한다', () => {
  const { tap, run, fighter } = room();
  tap(control.switch);
  run();
  tap(control.attack);
  run(12);
  tap(control.switch);
  run(5);
  expect(fighter.polarity).toBe('black');
  run();
  expect(fighter.polarity).toBe('white');
  expect(fighter.stamina).toBe(98);
  expect(fighter.action.kind).toBe('LOCOMOTION');
});

it('쿨타임이 끝나도 160ms 전에 만료된 전환은 발동하지 않는다', () => {
  const { tap, run, fighter } = room();
  tap(control.switch);
  run(7);
  tap(control.switch);
  run(13);
  expect(fighter.polarity).toBe('black');
});

it('적중 13틱 뒤 전환은 후딜을 취소하지 않는다', () => {
  const { tap, run, fighter } = room();
  tap(control.attack);
  run(19);
  expect(fighter.rhythmReady).toBe(true);
  tap(control.switch);
  run();
  expect(fighter.polarity).toBe('black');
  expect(fighter.stamina).toBe(86);
  expect(fighter.action.kind).toBe('ATTACK');
});

it('가드 누름을 유지해도 11틱에 경과가 초기화되지 않는다', () => {
  const { input, run, fighter, events } = room();
  input.set(control.guard, true);
  run();
  expect(fighter.snapshot()).toEqual({ kind: 'GUARD', elapsed: 0 });
  input.set(control.guard, true);
  run(11);
  expect(fighter.snapshot()).toEqual({ kind: 'GUARD', elapsed: 11 / 60 });
  expect(events.filter((e) => e.type === 'GUARD_START')).toHaveLength(1);
});

it('포커스를 잃으면 대기 중이던 공격도 무효화한다', () => {
  const { input, tap, run, events } = room();
  tap(control.attack);
  run(24);
  tap(control.attack);
  run();
  input.clear();
  run(8);
  expect(events.filter((e) => e.type === 'ATTACK_START')).toHaveLength(1);
});

it('동시 회피·가드·약공격에서 회피가 먼저이며 키 유지로 재회피하지 않는다', () => {
  const { input, tap, run, events, fighter } = room(5);
  input.set(control.dodge, true);
  input.set(control.right, true);
  tap(control.guard);
  tap(control.attack);
  run();
  expect(fighter.snapshot()).toEqual({ kind: 'DODGE', elapsed: 0, isStep: false });
  run(40);
  expect(fighter.sprinting).toBe(true);
  expect(events.filter((e) => e.type === 'DODGE')).toHaveLength(1);
  expect(events.find((e) => e.type === 'ATTACK_START' || e.type === 'GUARD_START')).toBeUndefined();
});

it('표적 파괴 시 록온이 해제되고 2초 후 표적을 다시 공격할 수 있다', () => {
  const { world, tap, run, events } = room();
  const drone = world.enemies[0];
  if (!drone) throw new Error('훈련용 표적이 필요합니다.');
  drone.hp = 40;
  tap(control.lock);
  tap(control.attack);
  run(7);
  expect(world.locked).toBeNull();
  expect(drone.hp).toBe(0);
  run(119);
  expect(drone.hp).toBe(0);
  run();
  expect(drone.hp).toBe(drone.maxHp);
  expect(events.filter((e) => e.type === 'DEFEATED')).toHaveLength(1);
});
