import { expect, it } from 'vitest';
import { control, Controls } from '../../simulation/controls';
import { createFixedLoop } from '../../simulation/fixedLoop';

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
