import { expect, it } from 'vitest';
import { mulberry32 } from '../../domain/shared/prng';

it('시드 0도 고정된 32비트 수열을 만들며 다른 생성기가 이를 소모하지 않는다', () => {
  const first = mulberry32(0);
  const second = mulberry32(0);
  const expected = [0.26642920868471265, 0.0003297457005828619, 0.2232720274478197];
  expect([first(), first(), first()]).toEqual(expected);
  expect([second(), second(), second()]).toEqual(expected);
  expect(mulberry32(1)()).not.toBe(expected[0]);
});
