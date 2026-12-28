import type { Polarity } from '../domain/combat/polarity';
import type { DefenseEvent, IncomingAttack } from '../domain/combat/defense';
import type { EntityId } from '../domain/shared/units';
import type { Shrine } from '../domain/progression/journey';
import type { Bosses } from '../domain/progression/growth';
import type { ShrineRow } from './field/campaign';

// 플레이어 중심에서 최초 접촉한 탄을 향한 단위 법선과 그 탄의 극성.
export type ShotContact = { x: number; y: number; z: number; polarity: Polarity };

type Contact = {
  target: EntityId;
  damage: number;
  castPolarity: Polarity;
  weak: boolean;
  x: number;
  y: number;
  z: number;
};
export type GameEvent = { tick: number } & (
  | {
      type: 'COUNTER_WARNING';
      tick: number;
      target: EntityId;
      polarity: Polarity;
      x: number;
      y: number;
      z: number;
      due: number;
      count: number;
    }
  | { type: 'COUNTER_SKIPPED'; target: EntityId }
  | {
      type: 'COUNTER_FIRE';
      polarity: Polarity;
      x: number;
      y: number;
      z: number;
      vx: number;
      vy: number;
      vz: number;
    }
  | { type: 'DRONE_TRIO' | 'SWORD_WAVE' | 'DUAL_RING' | 'SIDE_HOMING'; polarity: Polarity }
  | { type: 'SLAM_WARNING' | 'SLAM'; x: number; z: number; radius: number }
  | { type: 'FOLLOWUP_CANCELLED' | 'FOLLOWUP_DASH' }
  | { type: 'HIGHLAND_CLEARED' | 'NEW_RUN'; clears: number }
  | { type: 'BOSS_CHAIN'; boss: keyof Bosses; pattern: string }
  | { type: 'BOSS_START' | 'BOSS_DEFEATED'; boss: keyof Bosses }
  | { type: 'BOSS_PHASE' | 'BOSS_SWITCH'; boss: keyof Bosses; phase: 1 | 2; polarity: Polarity }
  | { type: 'SHOCKWAVE' | 'CROSS_FIRE'; polarity: Polarity }
  | { type: 'REST'; shrine: Shrine }
  | { type: 'LEAVE_SHRINE' }
  | { type: 'SHORTCUT_OPEN' | 'SHORTCUT_START' | 'SHORTCUT_ARRIVAL' }
  | { type: 'UPGRADE'; key: ShrineRow }
  | { type: 'CRYSTAL'; polarity: Polarity }
  | { type: 'HEAL' | 'ECHO_RECOVERED'; amount: number }
  | { type: 'ECHO_DROPPED'; amount: number; x: number; z: number }
  | { type: 'MOVE_START' | 'MOVE_STOP' | 'GUARD_START' }
  | { type: 'FOOTFALL'; x: number; z: number }
  | { type: 'LOCK'; target: EntityId | null }
  | { type: 'AGGRO' | 'LEASH' | 'HOME'; target: EntityId }
  | { type: 'ENTER_SITE' | 'ARENA_CLEARED'; site: number }
  | { type: 'WINDUP'; target: EntityId }
  | { type: 'RETRY'; optional: boolean; damage: number }
  | { type: 'CORRIDOR_REWARD'; amount: number }
  | { type: 'KNOCKBACK'; distance: number }
  | { type: 'LOWER_LANDING'; drop: number }
  | { type: 'CLIFF_FALL' }
  | { type: 'JUMP' | 'LAND' }
  | { type: 'DODGE'; isStep: boolean }
  | { type: 'ATTACK_START'; comboStep: 1 | 2 | 3 }
  | (Contact & {
      type: 'MELEE_HIT';
      drop: number;
      poiseDamage: number;
      comboStep: 1 | 2 | 3;
      first: boolean;
    })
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
  | (Contact & ({ type: 'HOMING_HIT' } | { type: 'SLASH_HIT'; first: boolean }))
  | { type: 'RELEASE_DENIED' | 'SLASH_MISSED' }
  | { type: 'BLADE_DROP' }
  | { type: 'GUARD_BREAK' | 'FALLEN' | 'RESTART' | 'CHARGE_START' }
  | { type: 'CHARGE_WARNING'; x: number; z: number }
  | { type: 'VOLLEY' | 'BEAM_WARNING' | 'BEAM_START'; polarity: Polarity; x: number; z: number }
  | {
      type: DefenseEvent['type'];
      source: IncomingAttack['kind'];
      // 발신자와 입사 방향은 첫 반동이 끝나기 전에 닿은 공격도 각각 보관한다.
      enemyId?: EntityId;
      incomingAngle?: number;
      shot?: ShotContact;
      counter?: boolean;
      damage: number;
      stamina: number;
      gauge: number;
    }
);
export type Emit = (event: GameEvent) => void;
