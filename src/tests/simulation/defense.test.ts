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
  expect(world.fighter.gauge).toBe(48);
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
  expect(world.fighter.gauge).toBeCloseTo(1.6);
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
  expect(world.fighter.gauge).toBe(16);
});

it('게이지 포화 뒤에도 동색 빔만 막고, 놓고 다시 받아도 퍼펙트는 한 번이다', () => {
  const { world, input, advance, events } = training();
  const beam = world.barrage.beams[0]!;
  beam.aim(world, 0, -2.5, Math.PI, 'white', 25);
  advance(60);
  input.set(control.guard, true);
  world.fighter.gauge = 100;
  advance(6);
  expect(world.barrage.absorbing).toBe(true);
  expect(world.barrage.absorbedAt).toBe(66);
  expect(world.fighter.gauge).toBe(100);
  input.set(control.guard, false);
  advance(1);
  expect(beam.blocked).toBe(false);
  expect(beam.contact).toBe('HIT');
  expect(world.barrage.absorbing).toBe(false);
  input.set(control.guard, true);
  advance(1);
  expect(beam.blocked).toBe(true);
  expect(world.barrage.absorbedAt).toBe(68);
  expect(events.filter((e) => e.type === 'PERFECT_BEAM')).toHaveLength(1);
  input.set(control.switch, true);
  advance(1);
  expect(world.fighter.lastDefense).toBe('PIERCE');
  expect(world.barrage.absorbing).toBe(false);
  advance(11);
  expect(beam.contact).toBe('PIERCE');
  expect(world.barrage.pressure).toBe(0);
});

it('두 번째 빔에 막기가 깨지면 두 광선 모두 그 틱에 검에서 체표로 옮긴다', () => {
  const { world, input, advance } = training();
  for (const beam of world.barrage.beams) beam.aim(world, 0, -2.5, Math.PI, 'white', 30);
  input.set(control.guard, true);
  advance(65);
  world.fighter.stamina = 0.7;
  advance(1);
  expect(world.fighter.action.kind).toBe('GUARD_BREAK');
  expect(world.barrage.absorbing).toBe(false);
  expect(world.barrage.beams.every((b) => b.contact === 'GUARD_BREAK')).toBe(true);
});
