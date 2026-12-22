import type { Polarity } from '../domain/combat/polarity';
import type { DefenseEvent, IncomingAttack } from '../domain/combat/defense';
import type { EntityId } from '../domain/shared/units';
import type { Shrine } from '../domain/progression/journey';
import type { Bosses } from '../domain/progression/growth';
import type { ShrineRow } from './field/campaign';

export type GameEvent = { tick: number } & (
  | { type: 'DRONE_TRIO' | 'SWORD_WAVE' | 'DUAL_RING' | 'SIDE_HOMING'; polarity: Polarity }
  | { type: 'SLAM_WARNING' | 'SLAM'; x: number; z: number; radius: number }
  | { type: 'FOLLOWUP_CANCELLED' | 'FOLLOWUP_DASH' }
  | { type: 'HIGHLAND_CLEARED' | 'NEW_RUN'; clears: number }
  | { type: 'BOSS_START' | 'BOSS_DEFEATED'; boss: keyof Bosses }
  | { type: 'BOSS_PHASE' | 'BOSS_SWITCH'; boss: keyof Bosses; phase: 1 | 2; polarity: Polarity }
  | { type: 'SHOCKWAVE' | 'CROSS_FIRE'; polarity: Polarity }
  | { type: 'REST'; shrine: Shrine }
  | { type: 'LEAVE_SHRINE' }
  | { type: 'UPGRADE'; key: ShrineRow }
  | { type: 'CRYSTAL'; polarity: Polarity }
  | { type: 'HEAL' | 'ECHO_RECOVERED'; amount: number }
  | { type: 'ECHO_DROPPED'; amount: number; x: number; z: number }
  | { type: 'MOVE_START' | 'MOVE_STOP' | 'GUARD_START' }
  | { type: 'FOOTFALL'; x: number; z: number }
  | { type: 'LOCK'; target: EntityId | null }
  | { type: 'AGGRO' | 'LEASH' | 'HOME'; target: EntityId }
  | { type: 'ENTER_SITE' | 'ARENA_CLEARED'; site: number }
  | { type: 'DODGE'; isStep: boolean }
  | { type: 'ATTACK_START'; comboStep: 1 | 2 | 3 }
  | { type: 'MELEE_HIT'; target: EntityId; damage: number; comboStep: 1 | 2 | 3 }
  | { type: 'POLARITY_SWITCHED'; to: Polarity; isRhythm: boolean; staminaGain: number }
  | { type: 'DEFEATED'; target: EntityId; polarity: Polarity; x: number; y: number; z: number }
  | {
      type: 'COMBO_ADVANCED' | 'COMBO_3_COMPLETED';
      polarity: Polarity;
      count: number;
      resonance: number;
      heals: number;
      crystalDropBoosted: boolean;
    }
  | {
      type: 'FIRE_HOMING_BARRAGE';
      castPolarity: Polarity;
      preferredColor: Polarity;
      targets: (EntityId | null)[];
    }
  | { type: 'SLASH'; castPolarity: Polarity }
  | { type: 'HOMING_HIT' | 'SLASH_HIT'; target: EntityId; damage: number; castPolarity: Polarity }
  | { type: 'RELEASE_DENIED' | 'SLASH_MISSED' }
  | { type: 'GUARD_BREAK' | 'FALLEN' | 'RESTART' | 'CHARGE_START' }
  | { type: 'CHARGE_WARNING'; x: number; z: number }
  | { type: 'VOLLEY' | 'BEAM_WARNING' | 'BEAM_START'; polarity: Polarity; x: number; z: number }
  | {
      type: DefenseEvent['type'];
      source: IncomingAttack['kind'];
      damage: number;
      stamina: number;
      gauge: number;
    }
);
export type Emit = (event: GameEvent) => void;
