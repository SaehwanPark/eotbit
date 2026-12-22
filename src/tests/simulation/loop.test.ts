import { expect, it } from 'vitest';
import { control, Controls } from '../../simulation/controls';
import { createFixedLoop, HitStop } from '../../simulation/fixedLoop';

it.each(['PERFECT_ABSORB', 'PERFECT_BEAM', 'ENEMY_PARRIED'] as const)(
  '%s가 겹쳐도 40ms만 멈추며 다음 입력을 보존한다',
  (type) => {
    const stop = new HitStop(),
      input = new Controls();
    let count = 0;
    const frame = createFixedLoop(() => {
      if (++count === 1) {
        stop.onEvent(type);
        stop.onEvent(type);
      } else {
        expect(input.pressed).toBe(control.melee);
      }
      input.endTick();
    }, stop);
    expect(frame(1 / 60)).toBe(1);
    input.set(control.melee, true);
    input.set(control.melee, false);
    expect(frame(0.039)).toBe(0);
    expect(frame(1 / 60)).toBe(0);
    expect(frame(0.0011)).toBe(1);
  },
);

it('같은 프레임에서 추가 판정을 멈추고 지속 흡수로 정지를 연장하지 않는다', () => {
  const stop = new HitStop();
  let tick = 0;
  const frame = createFixedLoop(
    () => stop.onEvent(++tick === 1 ? 'PERFECT_BEAM' : 'ABSORB_BEAM'),
    stop,
  );
  expect(frame(0.05)).toBe(1);
  expect(frame(0.05)).toBe(2);
  expect(frame(0.05)).toBe(3);
});

it('120Hz에서 잔여 시간을 누적하고 탭 복귀 뒤 3틱까지만 진행한다', () => {
  let count = 0;
  const frame = createFixedLoop(() => count++);
  for (let i = 0; i < 120; i++) frame(1 / 120);
  expect(count).toBe(60);
  expect(frame(1 / 120)).toBe(0);
  expect(frame(15)).toBe(3);
  expect(frame(1 / 120)).toBe(1);
  expect(count).toBe(64);
});

it('한 틱 안의 누름과 해제를 보존하고 유지 입력은 반복 누름으로 기록하지 않는다', () => {
  const input = new Controls();
  input.set(control.forward, true);
  input.set(control.forward, false);
  input.set(control.right, true);
  expect(input.pressed).toBe(control.forward | control.right);
  expect(input.held).toBe(control.right);
  input.endTick();
  input.set(control.right, true);
  expect(input.pressed).toBe(0);
  input.clear();
  expect(input.held).toBe(0);
});
