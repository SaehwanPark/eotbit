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
  expect(events).toEqual([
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
