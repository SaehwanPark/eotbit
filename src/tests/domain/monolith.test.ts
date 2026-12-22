import { expect, it } from 'vitest';
import {
  advanceMonolith,
  monolithColor,
  monolithAction,
  beamDuration,
  type MonolithClock,
} from '../../domain/bosses/monolith';

const opening: MonolithClock = { phase: 1, since: 1200 };
it('정확히 55%에서만 2페이즈 시계를 시작해 18초마다 흑과 백을 교대한다', () => {
  expect(advanceMonolith(opening, 1500, 551, 1000)).toEqual(opening);
  const phase = advanceMonolith(opening, 1501, 550, 1000);
  expect(phase).toEqual({ phase: 2, since: 1501 });
  expect(advanceMonolith(phase, 1545, 100, 1000)).toEqual(phase);
  expect(monolithColor(opening, 7000)).toBe('white');
  expect([0, 1079, 1080, 2159, 2160].map((dt) => monolithColor(phase, 1501 + dt))).toEqual([
    'black',
    'black',
    'white',
    'white',
    'black',
  ]);
});

it.each([
  [1, 186, 132],
  [2, 263, 90],
] as const)(
  '%i페이즈 빔 마지막 0.5초만 황금 링을 겹치고 종료 틱에 돌격한다',
  (phase, aim, duration) => {
    const clock = { phase, since: 159 };
    const at = clock.since + aim;
    expect(monolithAction(clock, at)).toBe('aim');
    expect(beamDuration(clock)).toBe(duration);
    const end = at + 66 + duration;
    expect(monolithAction(clock, end - 30)).toBe('warn');
    expect(monolithAction(clock, end - 1)).toBe(null);
    expect(monolithAction(clock, end)).toBe('rush');
  },
);
