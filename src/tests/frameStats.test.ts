import { expect, it } from 'vitest';
import { frameStats } from '../../tools/play/frameStats';

it('20개 중 19번째를 P95로 삼고 임계값에 걸친 지연을 포함한다', () => {
  const input = [100, 50, ...Array<number>(18).fill(10)];
  expect(frameStats(input)).toEqual({
    n: 20,
    p95: 50,
    p5fps: 20,
    p99: 100,
    p1fps: 10,
    ge50: 2,
    ge100: 1,
  });
  expect(input[0]).toBe(100);
});
it('결측 또는 0 간격을 제거해 성적을 만들지 않는다', () => {
  expect(() => frameStats([])).toThrow(RangeError);
  expect(() => frameStats([0, 10])).toThrow(RangeError);
});

it('100개 중 가장 긴 한 프레임은 P99 외에 별도 기록한다', () => {
  const s = frameStats([100, ...Array<number>(99).fill(16.667)]);
  expect(s.p99).toBe(16.667);
  expect(s.p1fps).toBeLessThan(60);
  expect(s.ge100).toBe(1);
});
