import { expect, it } from 'vitest';
import { entityId } from '../../domain/shared/units';
import { planBarrage } from '../../domain/combat/barragePlan';
import { beginRelease } from '../../domain/combat/release';

function fire() {
  const cast = beginRelease({ kind: 'LOCOMOTION' }, 'white', 100, {
    kind: 'ranged',
    view: {
      locked: 'black',
      combo: { count: 2, polarity: 'white' },
      visible: { white: true, black: true },
    },
  });
  if (cast?.type !== 'FIRE_HOMING_BARRAGE') throw new Error('기본 해방이 발동해야 합니다.');
  return cast;
}

it('우선색의 예상 치사량까지만 예약하고 남은 탄은 다른 색에 할당한다', () => {
  const allies = [
    { id: entityId(1), polarity: 'white', hp: 60, distanceSquared: 2 },
    { id: entityId(3), polarity: 'black', hp: 60, distanceSquared: 20 },
    { id: entityId(2), polarity: 'black', hp: 40, distanceSquared: 20 },
  ] as const;
  expect(planBarrage(fire(), allies)).toEqual([2, 3, 3, 1, 1, 1]);
  expect(allies[1].hp).toBe(60);
});

it('죽은 적에 배정하지 않고 모든 표적이 소진되면 남은 탄에 표적이 없다', () => {
  expect(
    planBarrage(fire(), [
      { id: entityId(2), polarity: 'black', hp: 0, distanceSquared: 1 },
      { id: entityId(1), polarity: 'white', hp: 1, distanceSquared: 2 },
    ]),
  ).toEqual([1, null, null, null, null, null]);
});

it('우선색 적이 기본 탄수를 채워도 같은 교전 구역의 나머지 모든 살아 있는 적에게 한 발씩 배정한다', () => {
  const allies = [
    { id: entityId(1), polarity: 'black', hp: 2000, distanceSquared: 4 },
    { id: entityId(2), polarity: 'white', hp: 32, distanceSquared: 9 },
    { id: entityId(3), polarity: 'white', hp: 32, distanceSquared: 16 },
    { id: entityId(4), polarity: 'black', hp: 0, distanceSquared: 1 },
  ] as const;
  expect(planBarrage(fire(), allies)).toEqual([1, 1, 1, 1, 1, 1, 2, 3]);
});
