import { expect, it } from 'vitest';
import { Controls, control } from '../../simulation/controls';
import { World, ROOM_RADIUS, type GameEvent } from '../../simulation/worldRuntime';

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
      if (tick === 15 || tick === 16) {
        const result = world.fighter.defend(
          { kind: 'projectile', polarity: 'black', damage: 5 },
          true,
        );
        expect(result.type).toBe(tick === 15 ? 'EVADE' : 'HIT');
      }
    }
    expect(Math.hypot(world.x, world.z - 5)).toBeCloseTo(locked ? 2.8 : 3.5);
    expect(world.fighter.stamina).toBe(80);
    input.set(control.guard, true);
    world.advance(input);
    expect(world.fighter.action.kind).toBe('GUARD');
  }
});

it('질주 60틱에는 양발이 뜨고 Space를 놓으면 기본 속도로 돌아간다', () => {
  const world = new World(0, () => {}),
    input = new Controls();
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
