import { expect, it } from 'vitest';
import { Controls, control } from '../../simulation/controls';
import { World, ROOM_RADIUS, type GameEvent } from '../../simulation/worldRuntime';
import { room } from './room';

it('대각선 이동을 정규화하고 입력이 바뀌는 틱만 기록한다', () => {
  const events: GameEvent[] = [];
  const world = new World(0, (event) => events.push(event));
  const input = new Controls();
  input.set(control.forward, true);
  input.set(control.right, true);
  for (let i = 0; i < 60; i++) world.advance(input);
  expect(Math.hypot(world.x, world.z - 5)).toBeCloseTo(5);
  input.clear();
  world.advance(input);
  expect(events.filter((e) => e.type !== 'FOOTFALL')).toEqual([
    { tick: 1, type: 'MOVE_START' },
    { tick: 61, type: 'MOVE_STOP' },
  ]);
});

it('이동 방향은 카메라를 따르고 훈련장 밖으로 나가지 않는다', () => {
  const world = new World(0, () => {});
  const input = new Controls();
  input.lookX = Math.PI / 2 / 0.004;
  input.set(control.forward, true);
  for (let i = 0; i < 300; i++) world.advance(input);
  expect(world.x).toBeGreaterThan(10);
  expect(Math.hypot(world.x, world.z)).toBeCloseTo(ROOM_RADIUS);
});

it('한 걸음의 경계에서 이동 거리의 반올림 오차로 발소리가 한 틱 밀리지 않는다', () => {
  for (const error of [-1e-11, 1e-11]) {
    const { world, input, run, events } = room(5);
    world.tuning.walkSpeed = 4.44 + error;
    input.set(control.forward, true);
    run(16);
    expect(events.filter((e) => e.type === 'FOOTFALL').map((e) => e.tick)).toEqual([15]);
  }
});

it('지지발을 고정하고 벽에 막힌 거리와 발소리를 누적하지 않는다', () => {
  const events: GameEvent[] = [];
  const world = new World(0, (e) => events.push(e)),
    input = new Controls();
  input.set(control.back, true);
  let contacts = 0;
  for (let i = 0; i < 105; i++) {
    const before = world.gait.feet.map((f) => ({ ...f }));
    world.advance(input);
    world.gait.feet.forEach((foot, index) => {
      const old = before[index]!;
      if (old.planted && foot.planted) {
        expect([foot.x, foot.z, foot.lift]).toEqual([old.x, old.z, 0]);
        contacts++;
      }
    });
  }
  expect(contacts).toBeGreaterThan(70);
  expect(world.stride).toBeCloseTo(8);
  expect(world.moving).toBe(false);
  const steps = events.filter((e) => e.type === 'FOOTFALL').length;
  for (let i = 0; i < 20; i++) world.advance(input);
  expect(events.filter((e) => e.type === 'FOOTFALL')).toHaveLength(steps);
});

it.each([true, false])('록온 %s 대시의 거리와 무적, 다음 행동을 독립적으로 처리한다', (locked) => {
  for (const direction of [
    0,
    control.right,
    control.left,
    control.forward,
    control.back,
    control.right | control.back,
  ]) {
    const world = new World(0, () => {}),
      input = new Controls();
    input.pressed = control.dodge | (locked ? control.lock : 0);
    input.held = direction;
    const end = locked ? 18 : 27;
    for (let tick = 1; tick <= end; tick++) {
      world.advance(input);
      expect(world.fighter.action.kind).toBe('DODGE');
      if (locked) expect(world.locked).toBe(world.enemies[0]);
      if (tick === 1) expect(world.stride).toBeGreaterThan(0.32);
      if (tick === 15 || tick === 16) {
        const result = world.fighter.defend(
          { kind: 'projectile', polarity: 'black', damage: 5 },
          true,
        );
        expect(result.type).toBe(tick === 15 ? 'EVADE' : 'HIT');
      }
    }
    expect(Math.hypot(world.x, world.z - 5)).toBeCloseTo(locked ? 3.5 : 4.2);
    expect(world.fighter.stamina).toBe(80);
    input.set(control.guard, true);
    world.advance(input);
    expect(world.fighter.action.kind).toBe('GUARD');
  }
});

it.each([true, false])('록온 %s 대시는 적 앞에서 멈추고 종료 틱에 공격을 잇는다', (locked) => {
  const { world, input, run, tap } = room();
  if (locked) tap(control.lock);
  tap(control.dodge);
  run(locked ? 17 : 26);
  tap(control.attack);
  run();
  expect(world.fighter.action.kind).toBe('DODGE');
  expect(world.z).toBeCloseTo(world.enemies[0]!.z + 1.45);
  expect(world.moving).toBe(false);
  expect(input.held).toBe(0);
  run();
  expect(world.fighter.action.kind).toBe('ATTACK');
});

it('벽에 막힌 대시는 남은 거리만큼 발소리와 변위를 더하지 않는다', () => {
  const { world, input, run, tap, events } = room(ROOM_RADIUS - 0.5);
  input.set(control.back, true);
  tap(control.dodge);
  run(48);
  expect(world.z).toBeCloseTo(ROOM_RADIUS);
  expect(world.stride).toBeCloseTo(0.5);
  expect(events.some((e) => e.type === 'FOOTFALL')).toBe(false);
});

it('스태미나가 소진되면 걸으면서 회복하고 대시 키 유지로 대시 없이 다시 달린다', () => {
  const { world, input, fighter, run, events } = room(5);
  fighter.stamina = 22;
  input.set(control.right, true);
  input.set(control.dodge, true);
  run(37);
  expect(fighter.sprinting).toBe(false);
  const start = world.x;
  run(30);
  expect(world.x - start).toBeCloseTo(2.5);
  expect(fighter.sprinting).toBe(false);
  run(10);
  expect(fighter.sprinting).toBe(true);
  expect(events.filter((e) => e.type === 'DODGE')).toHaveLength(1);
});

it('질주 60틱에는 양발이 뜨고 대시 키를 놓으면 기본 속도로 돌아간다', () => {
  const world = new World(0, () => {}),
    input = new Controls();
  world.z = 0;
  input.set(control.right, true);
  input.set(control.dodge, true);
  for (let i = 0; i < 27; i++) world.advance(input);
  const start = world.x;
  let airborne = 0;
  for (let i = 0; i < 60; i++) {
    world.advance(input);
    if (world.gait.feet.every((f) => f.lift > 0.02)) airborne++;
  }
  expect(world.x - start).toBeCloseTo(8);
  expect(world.fighter.stamina).toBeCloseTo(68);
  expect(airborne).toBeGreaterThan(10);
  input.set(control.dodge, false);
  const last = world.x;
  world.advance(input);
  expect(world.x - last).toBeCloseTo(5 / 60);
});

it('일반 이동은 1초 동안 5m를 긴 세 걸음으로 달리고 정지 입력 즉시 멈춘다', () => {
  const { world, input, run, events } = room(5);
  input.set(control.right, true);
  run(60);
  expect(world.x).toBeCloseTo(5);
  const feet = events.filter((e) => e.type === 'FOOTFALL');
  expect(feet).toHaveLength(3);
  // 횡이동에서 두 발은 진행축을 따라 벌어진다. 같은 발의 두 착지로 보폭을 잰다.
  expect(feet[2]!.x - feet[0]!.x).toBeCloseTo(2 * 1.48);
  input.clear();
  run();
  expect(world.x).toBeCloseTo(5);
  expect(world.gait.brake).toBeGreaterThan(0);
});

it('횡이동 반전과 뒷걸음, 대각선 해제는 시점을 돌리지 않는다', () => {
  const { world, input, run } = room(5);
  input.set(control.left, true);
  run(12);
  expect(world.x).toBeCloseTo(-1);
  input.set(control.left, false);
  input.set(control.right, true);
  run(12);
  expect(world.x).toBeCloseTo(0);
  input.set(control.back, true);
  run(12);
  expect(world.x).toBeCloseTo(Math.SQRT1_2);
  expect(world.z).toBeCloseTo(5 + Math.SQRT1_2);
  input.set(control.right, false);
  run(12);
  expect(world.z).toBeCloseTo(6 + Math.SQRT1_2);
  expect(world.facing).toBe(0);
  expect(world.gait.turn).toBe(0);
  input.clear();
  input.lookX = 70;
  run();
  expect(world.facing).toBeCloseTo(0.28);
});

it('양쪽을 함께 누른 축은 이동과 회피 조합에서 상쇄한다', () => {
  const { world, input, run, tap } = room(5);
  tap(control.left);
  run();
  input.set(control.left, true);
  input.set(control.right, true);
  input.set(control.modifier, true);
  tap(control.dodge);
  run();
  expect(world.moving).toBe(false);
  expect(world.fighter.stamina).toBe(100);
  input.set(control.modifier, false);
  input.set(control.forward, true);
  run(12);
  expect(world.z).toBeCloseTo(4);
  expect(world.x).toBeCloseTo(0);
});

it('시점을 돌려도 사이드 대시 경로는 그대로이고 첫 막기는 새 정면에서 받는다', () => {
  const { world, input, run, tap } = room(5);
  input.set(control.right, true);
  tap(control.dodge);
  run(4);
  input.lookX = -Math.PI / 2 / world.tuning.sensitivity;
  run(23);
  expect(world.facing).toBeCloseTo(-Math.PI / 2);
  expect(world.x).toBeCloseTo(4.2);
  expect(world.z).toBeCloseTo(5);
  input.set(control.guard, true);
  run();
  expect(world.fighter.age).toBe(0);
  expect(world.defend({ kind: 'slash', damage: 2 }, -1, 0).type).toBe('BLOCK');
  expect(world.defend({ kind: 'slash', damage: 2 }, 1, 0).type).toBe('HIT');
});

it('횡이동 후 첫 베기는 개시 때의 정면에만 맞는다', () => {
  const { world, input, run, tap } = room(5);
  input.set(control.right, true);
  tap(control.dodge);
  run(27);
  const front = world.enemies[1]!,
    side = world.enemies[2]!;
  front.x = world.x;
  front.z = world.z - 1.8;
  side.x = world.x + 1.8;
  side.z = world.z;
  tap(control.attack);
  run();
  const { action, age } = world.fighter;
  expect(age).toBe(0);
  if (action.kind !== 'ATTACK') throw Error('첫 칼 누락');
  input.lookX = Math.PI / 2 / world.tuning.sensitivity;
  run(action.activeAt - world.tick);
  expect(front.hp).toBeLessThan(front.maxHp);
  expect(side.hp).toBe(side.maxHp);
});

it('고정 스텝은 바꾼 적을 바라보며 해제 뒤에도 발동한 경로를 유지한다', () => {
  const { world, input, run, tap } = room(5);
  input.set(control.right, true);
  tap(control.lock);
  tap(control.dodge);
  run(5);
  tap(control.cycle);
  run();
  const enemy = world.enemies[1]!;
  expect(world.locked).toBe(enemy);
  expect(world.facing).toBeCloseTo(Math.atan2(enemy.x - world.x, world.z - enemy.z));
  tap(control.lock);
  input.lookX = 35;
  run(12);
  expect(world.facing).toBe(world.yaw);
  expect(world.x).toBeCloseTo(3.5);
  expect(world.z).toBeCloseTo(5);
});
