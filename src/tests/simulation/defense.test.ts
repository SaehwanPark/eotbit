import { it, expect } from 'vitest';
import { Controls, control } from '../../simulation/controls';
import { World, type GameEvent } from '../../simulation/worldRuntime';
import { hazards } from '../../domain/combat/constants';

function training() {
  const events: GameEvent[] = [];
  const world = new World(0, (event) => events.push(event));
  const input = new Controls();
  function advance(count: number) {
    for (let i = 0; i < count; i++) world.advance(input);
  }
  return { world, input, advance, events };
}

it('10틱에 퍼펙트로 오라가 발생하고 18틱 뒤 후방 탄은 피격된다', () => {
  const { world, input, advance, events } = training();
  input.set(control.guard, true);
  advance(10);
  function hit(front: boolean) {
    const sign = front ? 1 : -1;
    world.barrage.shots.spawn(
      'white',
      world.x,
      hazards.playerHeight,
      world.z - sign,
      0,
      0,
      sign * 48,
    );
    advance(1);
  }
  hit(true);
  advance(16);
  hit(false);
  hit(false);
  expect(events.slice(-3).map((e) => [e.tick, e.type])).toEqual([
    [11, 'PERFECT_ABSORB'],
    [28, 'AURA_ABSORB'],
    [29, 'HIT'],
  ]);
  expect(world.fighter.gauge).toBe(24);
  expect(world.fighter.hp).toBe(80);
});

it('두 빔의 소모를 모두 적용하고 가드 회복은 틱당 한 번만 더한다', () => {
  const { world, input, advance } = training();
  input.set(control.guard, true);
  world.fighter.stamina = 80;
  for (const beam of world.barrage.beams) beam.aim(world, 0, -2.5, Math.PI, 'white', 60);
  advance(65);
  const before = world.fighter.stamina;
  advance(1);
  expect(world.fighter.stamina).toBeCloseTo(before + (8 - 28 - 28) / 60);
  expect(world.fighter.gauge).toBeCloseTo(0.8);
});

it('탈진은 60틱이고 48틱부터 회복하며 가드 유지로 저스트가 되살아나지 않는다', () => {
  const { world, input, advance } = training();
  input.set(control.guard, true);
  world.fighter.stamina = 20;
  world.barrage.shots.spawn('black', 0, hazards.playerHeight, 4.4, 0, 0, 1);
  advance(48);
  expect(world.fighter.stamina).toBe(0);
  advance(1);
  expect(world.fighter.stamina).toBeCloseTo(38 / 60);
  expect(world.fighter.action.kind).toBe('GUARD_BREAK');
  advance(11);
  world.barrage.shots.spawn('white', 0, hazards.playerHeight, 4.4, 0, 0, 1);
  advance(1);
  expect(world.fighter.lastDefense).toBe('ABSORB');
  expect(world.fighter.gauge).toBe(8);
});
