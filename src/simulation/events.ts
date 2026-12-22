import type { Polarity } from '../domain/combat/polarity';
import type { DefenseEvent, IncomingAttack } from '../domain/combat/defense';
import type { EntityId } from '../domain/shared/units';

export type GameEvent = { tick: number } & (
  | { type: 'MOVE_START' | 'MOVE_STOP' | 'GUARD_START' }
  | { type: 'LOCK'; target: EntityId | null }
  | { type: 'DODGE'; isStep: boolean }
  | { type: 'ATTACK_START'; comboStep: 1 | 2 | 3 }
  | { type: 'MELEE_HIT'; target: EntityId; damage: number; comboStep: 1 | 2 | 3 }
  | { type: 'POLARITY_SWITCHED'; to: Polarity; isRhythm: boolean; staminaGain: number }
  | { type: 'DEFEATED'; target: EntityId; polarity: Polarity }
  | { type: 'GUARD_BREAK' | 'FALLEN' | 'RESTART' | 'CHARGE_WARNING' | 'CHARGE_START' }
  | { type: 'VOLLEY' | 'BEAM_WARNING' | 'BEAM_START'; polarity: Polarity }
  | {
      type: DefenseEvent['type'];
      source: IncomingAttack['kind'];
      damage: number;
      stamina: number;
      gauge: number;
    }
);
export type Emit = (event: GameEvent) => void;
