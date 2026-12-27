import { expect, it } from 'vitest';
import {
  openEclipse,
  advanceEclipse,
  eclipseAction,
  ticksUntilWave,
} from '../../domain/bosses/eclipse';

it('세 준비 동작은 발사 틱에서 닫히고 2단계에는 예고하지 않는다', () => {
  const start = openEclipse(200, 1000);
  for (const at of [264, 309, 354, 1164]) {
    expect(ticksUntilWave(start, at - 1)).toBe(1);
    expect(ticksUntilWave(start, at)).toBe(0);
    expect(eclipseAction(start, at)).toBe('wave');
  }
  expect(ticksUntilWave(start, 355)).toBe(Infinity);
  const next = advanceEclipse(start, 250, 600, 1000);
  expect(ticksUntilWave(next, 314)).toBe(Infinity);
});

it('검기·측면 돌격·드론 소환이 끝나면 색을 바꾸며 체력 손실 기준도 재설정한다', () => {
  const start = openEclipse(200, 1000);
  const a = advanceEclipse(start, 385, 990, 1000, 'pattern');
  const b = advanceEclipse(a, 663, 870, 1000, 'pattern');
  expect(b.polarity).toBe('white');
  const c = advanceEclipse(b, 1060, 812, 1000, 'pattern');
  expect(c).toMatchObject({ phase: 1, polarity: 'black', patterns: 0, baseline: 812 });
  expect(advanceEclipse(c, 1077, 613, 1000)).toBe(c);
  expect(advanceEclipse(c, 1078, 612, 1000).polarity).toBe('white');
});

it('한 번에 60%까지 내려가면 2페이즈를 우선하고 특수기 반전 후에도 15초 시계가 유지된다', () => {
  const p = advanceEclipse(openEclipse(0, 1000), 20, 600, 1000, 'pattern');
  expect(p).toMatchObject({ phase: 2, polarity: 'black', since: 20, nextFlip: 920 });
  const a = advanceEclipse(p, 610, 590, 1000, 'special');
  expect(a.polarity).toBe('white');
  expect(advanceEclipse(a, 919, 590, 1000)).toBe(a);
  expect(advanceEclipse(a, 920, 590, 1000, 'special')).toMatchObject({
    polarity: 'black',
    nextFlip: 1820,
  });
});

it('쌍극 링은 45틱 간격으로 교차하고 두 번째 돌격에는 별도 전조를 둔다', () => {
  const p = advanceEclipse(openEclipse(0, 1000), 20, 599, 1000);
  expect([160, 205, 250, 295, 624, 666, 725].map((t) => eclipseAction(p, t + 20))).toEqual([
    'whiteRing',
    'blackRing',
    'whiteRing',
    'blackRing',
    'warn',
    'dash',
    'warnAgain',
  ]);
});
