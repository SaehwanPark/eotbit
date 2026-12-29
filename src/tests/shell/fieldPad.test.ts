import { expect, it } from 'vitest';
import { fieldPad } from '../../shell/engine/fieldPad';
import { room } from '../simulation/room';

it('메뉴에서 누른 B는 놓아야 발동하고 오른쪽 스틱은 이동 중에도 시점만 돌린다', () => {
  const { world, input, run, events } = room(5);
  const poll = fieldPad(input);
  function sample(x: number, pan: number, b: boolean) {
    const key = (pressed: boolean) => ({ pressed, touched: pressed, value: Number(pressed) });
    poll({ axes: [x, 0, pan, 0], buttons: [key(false), key(b)] });
    run();
  }
  input.clear();
  sample(-1, 0, true);
  expect(world.moving).toBe(false);
  sample(0, 0, false);
  sample(-1, 0, true);
  for (let i = 0; i < 26; i++) sample(-1, 1, true);
  expect(world.x).toBeCloseTo(-4.2);
  expect(world.z).toBeCloseTo(5);
  expect(world.facing).toBeCloseTo(1.04);
  sample(-1, 0, true);
  expect(world.fighter.sprinting).toBe(true);
  expect(events.filter((e) => e.type === 'DODGE')).toHaveLength(1);
  poll(undefined);
  run();
  expect(world.moving).toBe(false);
});
