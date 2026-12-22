import { expect, it } from 'vitest';
import { withinSwing } from '../../simulation/collisionSweep';
import { control } from '../../simulation/controls';
import { InputBuffer } from '../../simulation/inputBuffer';

it('누른 틱부터 즉시 쓸 수 있고 9틱 뒤까지 남으며 10틱 뒤에는 만료된다', () => {
  const buffer = new InputBuffer();
  buffer.push(control.switch | control.dodge, 1);
  expect(buffer.has(control.dodge)).toBe(true);
  buffer.consume(control.dodge);
  buffer.push(0, 10);
  expect(buffer.has(control.dodge)).toBe(false);
  expect(buffer.has(control.switch)).toBe(true);
  buffer.push(0, 11);
  expect(buffer.has(control.switch)).toBe(false);
});

it('130도 검격은 사거리와 좌우 반각을 넘은 대상에 닿지 않는다', () => {
  const inside = (angle: number) =>
    withinSwing(Math.sin((angle * Math.PI) / 180), -Math.cos((angle * Math.PI) / 180), 0, 2);
  expect(inside(65)).toBe(true);
  expect(inside(-65)).toBe(true);
  expect(inside(66)).toBe(false);
  expect(inside(180)).toBe(false);
  expect(withinSwing(2, 0, Math.PI / 2, 2)).toBe(true);
  expect(withinSwing(2.01, 0, Math.PI / 2, 2)).toBe(false);
});
