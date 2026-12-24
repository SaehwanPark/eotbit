import { begin, difficulties } from '../../../src/domain/progression/difficulty';
import { newJourney } from '../../../src/domain/progression/journey';
import { Pilot } from './pilot';
import { travel } from './encounter';
import assert from 'node:assert/strict';

export function counterDemo(value: string | undefined) {
  const difficulty = difficulties.find((d) => d === value);
  assert(difficulty);
  const initialSave = { ...newJourney(2026), rating: begin(difficulty) };
  const p = new Pilot(initialSave);
  p.act(1, [], ['confirm']);
  travel(p, 0, 1);
  p.act(100);
  p.checkpoint(true);
  const count = p.events.filter((e) => e.type === 'COUNTER_FIRE').length;
  assert.equal(count, difficulty === 'easy' ? 0 : difficulty === 'normal' ? 3 : 6);
  if (difficulty !== 'easy') {
    assert(p.events.some((e) => e.type === 'ABSORB' && e.counter));
    assert(p.events.some((e) => e.type === 'FIRE_HOMING_BARRAGE'));
  }
  return { seed: initialSave.seed, initialSave, mode: 'field', steps: p.steps };
}
