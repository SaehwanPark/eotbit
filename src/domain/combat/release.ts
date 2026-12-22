import type { KillCombo } from '../progression/combo';
import { offense } from './constants';
import type { PlayerAction } from './player';
import { opposite, type Polarity } from './polarity';

interface TargetView {
  readonly locked: Polarity | null;
  readonly combo: KillCombo;
  readonly visible: Readonly<Record<Polarity, boolean>>;
}

export function preferredColor(saber: Polarity, { locked, combo, visible }: TargetView): Polarity {
  if (locked !== null && visible[locked]) return locked;
  if (combo.count !== 0 && visible[combo.polarity]) return combo.polarity;
  return opposite(saber);
}

type ReleaseRequest =
  { readonly kind: 'ranged'; readonly view: TargetView } | { readonly kind: 'melee' };

export function releaseThreshold(split: boolean) {
  return split ? 50 : offense.fullGauge;
}

export function beginRelease(
  action: PlayerAction,
  saber: Polarity,
  gauge: number,
  request: ReleaseRequest,
  split = false,
) {
  if (action.kind !== 'LOCOMOTION' || gauge < releaseThreshold(split)) return null;
  const partial = gauge < offense.fullGauge;
  const power = partial ? 0.55 : 1;
  const cast = {
    castPolarity: saber,
    gaugeCost: partial ? 50 : offense.fullGauge,
    resetRecoveryDelay: true,
  } as const;
  if (request.kind === 'ranged') {
    return {
      ...cast,
      type: 'FIRE_HOMING_BARRAGE',
      preferredColor: preferredColor(saber, request.view),
      count: offense.barrageSize,
      power,
    } as const;
  }
  return {
    ...cast,
    type: 'SLASH',
    power: offense.meleePower * power,
    superArmor: true,
    damageTaken: offense.meleeDamageTaken,
    missRecovery: offense.missRecovery,
  } as const;
}

export type Release = NonNullable<ReturnType<typeof beginRelease>>;
