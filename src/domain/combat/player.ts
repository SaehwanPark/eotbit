import type { Seconds } from '../shared/units';
import { offense, timing } from './constants';
import { opposite, type Polarity } from './polarity';

export type PlayerAction =
  | { readonly kind: 'LOCOMOTION' }
  | { readonly kind: 'GUARD'; readonly elapsed: Seconds }
  | { readonly kind: 'DODGE'; readonly elapsed: Seconds; readonly isStep: boolean }
  | {
      readonly kind: 'ATTACK';
      readonly comboStep: 1 | 2 | 3;
      readonly phase: 'startup' | 'active' | 'recovery';
      readonly sinceHit: Seconds | null;
    }
  | { readonly kind: 'RELEASE_RANGED' | 'RELEASE_MELEE'; readonly castPolarity: Polarity }
  | { readonly kind: 'RELEASE_RECOVERY'; readonly remaining: Seconds }
  | { readonly kind: 'GUARD_BREAK'; readonly remaining: Seconds };

export type SwordState = {
  readonly action: PlayerAction;
  readonly polarity: Polarity;
  readonly switchCooldown: Seconds;
};

export function isRhythmWindow(action: PlayerAction): boolean {
  return (
    action.kind === 'ATTACK' &&
    action.phase === 'recovery' &&
    action.sinceHit !== null &&
    action.sinceHit <= timing.rhythm
  );
}

export function switchSword(state: SwordState) {
  const { action, switchCooldown, polarity } = state;
  if (switchCooldown > 0) return null;
  if (action.kind === 'ATTACK' && action.phase !== 'recovery') return null;
  if (
    action.kind === 'GUARD_BREAK' ||
    action.kind === 'RELEASE_RECOVERY' ||
    action.kind === 'RELEASE_MELEE' ||
    action.kind === 'RELEASE_RANGED'
  )
    return null;

  const isRhythm = isRhythmWindow(action);
  return {
    type: 'POLARITY_SWITCHED',
    to: opposite(polarity),
    cooldown: timing.switchCooldown,
    isRhythm,
    action: isRhythm ? { kind: 'LOCOMOTION' } : action,
    staminaGain: isRhythm ? offense.rhythmStamina : 0,
  } as const;
}
