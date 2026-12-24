import { it, expect } from 'vitest';
import { begin, changeRating, completed } from '../../domain/progression/difficulty';
import { newJourney, nextRun } from '../../domain/progression/journey';
import { travelTo } from '../../domain/progression/travel';
import { Controls, control } from '../../simulation/controls';
import { World } from '../../simulation/worldRuntime';

it('비석의 취소·확정과 재도전에서 보유 자원과 등급을 분리한다', () => {
  const start = {
    ...newJourney(4),
    introSeen: true,
    heals: 4,
    resonance: 150,
    echo: { x: 4, z: -40, amount: 42 },
    rating: begin('hard', 'normal'),
    completions: 1,
    clears: 1,
  };
  const w = new World(4, () => {}, 'field', start);
  const c = w.campaign!;
  const input = new Controls();
  const tap = (...keys: number[]) => {
    for (const key of keys) {
      input.pressed = key;
      w.advance(input);
    }
  };
  const enemy = w.field!.enemies[0]!;
  enemy.mode = 'pursue';
  tap(control.interact);
  expect(c.menu).toBe(false);
  w.respawn();
  tap(control.interact, control.ranged, control.down, control.close);
  expect(c.snapshot()).toEqual(start);
  tap(control.ranged, control.down, control.confirm, control.ranged, control.up, control.confirm);
  w.respawn();
  expect(c.snapshot()).toEqual({
    ...start,
    rating: { difficulty: 'hard', lowest: 'easy', best: 'normal' },
  });
  expect(completed(c.data.rating)).toBe('normal');
  const next = nextRun(c.snapshot());
  expect(completed(next.rating)).toBe('hard');
  expect(
    travelTo({ ...next, bosses: { monolith: true, eclipse: true } }, 2, 'entrance')?.rating,
  ).toEqual(next.rating);
  expect(changeRating(next.rating, 'normal').lowest).toBe('normal');
});
