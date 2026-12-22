import { expect, it } from 'vitest';
import { switchSword } from '../../domain/combat/player';
import { beginRelease } from '../../domain/combat/release';
import { emptyCombo, rewardKill } from '../../domain/progression/combo';
import { seconds } from '../../domain/shared/units';

const white = { polarity: 'white', baseResonance: 100 } as const;
const idle = { kind: 'LOCOMOTION' } as const;

it('백·백·검 전환·백 엘리트·백에서 3콤보 보상은 한 번만 지급된다', () => {
  const first = rewardKill(emptyCombo, white);
  const second = rewardKill(first.combo, white);
  const switched = switchSword({ action: idle, polarity: 'white', switchCooldown: seconds(0) });
  expect(switched?.to).toBe('black');
  const elite = rewardKill(second.combo, { ...white, baseResonance: 500 });
  const fourth = rewardKill(elite.combo, white);
  expect(
    [first, second, elite, fourth].map((k) => [
      k.resonance,
      k.gaugeGain,
      k.healGain,
      k.crystalDropBoosted,
    ]),
  ).toEqual([
    [100, 0, 0, false],
    [130, 15, 0, false],
    [1100, 0, 1, true],
    [100, 0, 0, false],
  ]);
  expect(elite.combo).toEqual({ count: 0 });
  expect(fourth.combo).toEqual({ count: 1, polarity: 'white' });
});

it('백 2콤보에서 흑 표적에 발사한 뒤 실제 흑 처치로만 색이 바뀐다', () => {
  const combo = rewardKill(rewardKill(emptyCombo, white).combo, white).combo;
  const shot = beginRelease(idle, 'white', 100, {
    kind: 'ranged',
    view: { locked: 'black', combo, visible: { white: true, black: true } },
  });
  expect(shot).toMatchObject({ preferredColor: 'black', castPolarity: 'white' });
  expect(combo).toEqual({ count: 2, polarity: 'white' });
  expect(rewardKill(combo, { ...white, polarity: 'black' })).toMatchObject({
    combo: { count: 1, polarity: 'black' },
    resonance: 100,
    healGain: 0,
    gaugeGain: 0,
  });
});
