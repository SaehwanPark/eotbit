import type { Polarity } from '../combat/polarity';

export type KillCombo =
  { readonly count: 0 } | { readonly count: 1 | 2; readonly polarity: Polarity };

export const emptyCombo: KillCombo = { count: 0 };

export interface DefeatedEnemy {
  readonly polarity: Polarity;
  readonly baseResonance: number;
}

// 호출자는 실제 사망에 대해서만 호출한다. 판정 중 검의 색이나 표적 예약은 참조하지 않는다.
export function rewardKill(combo: KillCombo, enemy: DefeatedEnemy) {
  const { polarity, baseResonance } = enemy;
  const prior = combo.count !== 0 && combo.polarity === polarity ? combo.count : 0;
  const next: KillCombo = prior === 2 ? emptyCombo : { count: prior === 1 ? 2 : 1, polarity };
  const multiplier = prior === 2 ? 22 : prior === 1 ? 13 : 10;
  return {
    type: prior === 2 ? 'COMBO_3_COMPLETED' : 'COMBO_ADVANCED',
    polarity,
    combo: next,
    resonance: Math.round((baseResonance * multiplier) / 10),
    gaugeGain: prior === 1 ? 15 : 0,
    healGain: prior === 2 ? 1 : 0,
    crystalDropBoosted: prior === 2,
  } as const;
}
