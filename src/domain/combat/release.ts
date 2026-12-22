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

export const releaseThreshold = 20;

export function releaseBudget(gauge: number, split: boolean) {
  const gaugeCost = split ? gauge / 2 : gauge;
  return { gaugeCost, power: (gaugeCost / offense.fullGauge) * (split ? 1.1 : 1) };
}

export function beginRelease(
  action: PlayerAction,
  saber: Polarity,
  gauge: number,
  request: ReleaseRequest,
  split = false,
) {
  if (action.kind !== 'LOCOMOTION' || gauge < releaseThreshold) return null;
  const { gaugeCost, power } = releaseBudget(gauge, split);
  const cast = {
    castPolarity: saber,
    gaugeCost,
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
