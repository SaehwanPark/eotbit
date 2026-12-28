import { type EntityId, type Seconds, assertNever } from '../shared/units';
import type { attributes, Core } from '../progression/growth';
import { defense, offense, stamina, timing } from './constants';
import type { PlayerAction } from './player';
import type { Polarity } from './polarity';

export type IncomingAttack =
  | { readonly kind: 'slash'; readonly enemyId?: EntityId; readonly damage: number }
  | { readonly kind: 'slam'; readonly damage: number }
  | {
      readonly kind: 'projectile';
      readonly wave?: true;
      readonly counterGauge?: number;
      readonly polarity: Polarity;
      readonly damage: number;
    }
  | { readonly kind: 'charge'; readonly enemyId: EntityId; readonly damage: number }
  | {
      readonly kind: 'beam';
      readonly polarity: Polarity;
      readonly damagePerSecond: number;
      readonly dt: Seconds;
      readonly contact:
        | { readonly kind: 'entry' }
        | { readonly kind: 'sustain'; readonly sincePerfect: Seconds | null };
    };

export interface DefenseState {
  readonly action: PlayerAction;
  readonly polarity: Polarity;
  readonly inGuardArc: boolean;
  readonly auraActive: boolean;
}

function absorbBeam(attack: Extract<IncomingAttack, { kind: 'beam' }>, just: boolean) {
  const { contact, dt } = attack;
  const perfect = contact.kind === 'entry' && just;
  const elapsed = contact.kind === 'sustain' ? contact.sincePerfect : perfect ? 0 : null;
  // 경계에 걸친 샘플에서는 면제 시간이 끝난 뒤의 길이에만 비용을 매긴다.
  const paid =
    elapsed === null || elapsed >= timing.freeBeam
      ? dt
      : Math.max(0, elapsed + dt - timing.freeBeam);
  return {
    type: perfect ? 'PERFECT_BEAM' : 'ABSORB_BEAM',
    damage: 0,
    staminaDelta: paid === 0 ? 0 : -defense.beamCostPerSecond * paid,
    gaugeDelta: defense.beamGaugePerSecond * dt + (perfect ? defense.perfectBeamBonus : 0),
  } as const;
}

export function resolveDefense(state: DefenseState, attack: IncomingAttack) {
  const { action, polarity, inGuardArc, auraActive } = state;
  if (action.kind === 'DODGE' && action.elapsed < timing.dodgeInvincibility) {
    return { type: 'EVADE', damage: 0, staminaDelta: 0, gaugeDelta: 0 } as const;
  }
  if (auraActive && attack.kind === 'projectile' && attack.polarity === polarity) {
    return {
      type: 'AURA_ABSORB',
      damage: 0,
      staminaDelta: 0,
      gaugeDelta: attack.counterGauge ?? defense.projectileGauge,
    } as const;
  }

  const damage = attack.kind === 'beam' ? attack.damagePerSecond * attack.dt : attack.damage;
  if (action.kind !== 'GUARD' || !inGuardArc || attack.kind === 'slam') {
    const scale = action.kind === 'RELEASE_MELEE' ? offense.meleeDamageTaken : 1;
    return { type: 'HIT', damage: damage * scale, staminaDelta: 0, gaugeDelta: 0 } as const;
  }

  const just = action.elapsed <= timing.just;
  if (attack.kind === 'slash')
    return { type: 'BLOCK', damage: 0, staminaDelta: -16, gaugeDelta: 0 } as const;
  if (attack.kind === 'charge') {
    if (just) {
      return {
        type: 'ENEMY_PARRIED',
        enemyId: attack.enemyId,
        groggy: timing.parryStun,
        damage: 0,
        staminaDelta: 0,
        gaugeDelta: defense.parryGauge,
      } as const;
    }
    return {
      type: 'BLOCK',
      damage: damage * defense.blockChargeDamageScale,
      staminaDelta: -defense.blockChargeCost,
      gaugeDelta: 0,
    } as const;
  }

  if (attack.polarity !== polarity) {
    const cost =
      attack.kind === 'beam'
        ? defense.oppositeBeamCostPerSecond * attack.dt
        : defense.oppositeProjectileCost;
    return {
      type: 'PIERCE',
      damage: damage * defense.oppositeDamageScale,
      staminaDelta: -cost,
      gaugeDelta: 0,
    } as const;
  }
  switch (attack.kind) {
    case 'beam':
      return absorbBeam(attack, just);
    case 'projectile':
      if (just) {
        return {
          type: 'PERFECT_ABSORB',
          aura: timing.aura,
          damage: 0,
          staminaDelta: defense.perfectStamina,
          gaugeDelta:
            attack.counterGauge !== undefined ? attack.counterGauge * 2 : defense.perfectGauge,
        } as const;
      }
      return {
        type: 'ABSORB',
        damage: 0,
        staminaDelta: -defense.projectileCost,
        gaugeDelta: attack.counterGauge ?? defense.projectileGauge,
      } as const;
    default:
      return assertNever(attack);
  }
}

export type DefenseEvent = ReturnType<typeof resolveDefense>;

export interface Vitals {
  readonly hp: number;
  readonly stamina: number;
  readonly maxStamina: number;
  readonly gauge: number;
}

// 빔은 접촉 구간의 가드 회복과 소모를 함께 정산한다. 정지 상태에서 별도로 회복을 더하지 않는다.
export function applyDefense(
  vitals: Vitals,
  event: DefenseEvent,
  guardDuration?: Seconds,
  stats?: ReturnType<typeof attributes>,
  core?: Core | null,
) {
  const recovery = (guardDuration ?? 0) * stamina.guardRecoveryPerSecond * (stats?.regen ?? 1);
  const absorb =
    event.type === 'ABSORB' || event.type === 'ABSORB_BEAM' || event.type === 'PERFECT_BEAM';
  const perfect =
    event.type === 'PERFECT_ABSORB' ||
    event.type === 'PERFECT_BEAM' ||
    event.type === 'ENEMY_PARRIED';
  const guardian = core === 'guardian';
  const beam = event.type === 'ABSORB_BEAM' || event.type === 'PERFECT_BEAM';
  const stability = absorb ? (stats?.stability ?? 1) : 1;
  const next =
    vitals.stamina + event.staminaDelta * stability * (guardian && beam ? 0.8 : 1) + recovery;
  // 60Hz에서 1/3씩 소모하면 정확히 5초인 지점에 미세한 반올림 잔차가 남는다.
  const broken = event.staminaDelta < 0 && next < 1e-9;
  // 수호 코어는 빔 최초 진입 보너스만 증폭한다. 지속 충전과 돌격 패링은 그대로다.
  const bonus =
    event.type === 'PERFECT_BEAM'
      ? defense.perfectBeamBonus
      : event.type === 'PERFECT_ABSORB'
        ? event.gaugeDelta
        : 0;
  const gauge =
    vitals.gauge +
    (event.gaugeDelta + (guardian ? bonus * 0.2 : 0)) * (stats?.absorption ?? 1) +
    (perfect ? (stats?.perfectBonus ?? 0) : 0);
  return {
    hp: Math.max(0, vitals.hp - event.damage),
    stamina: broken ? 0 : Math.min(vitals.maxStamina, next),
    maxStamina: vitals.maxStamina,
    gained: gauge - vitals.gauge,
    overflow: Math.max(0, gauge - offense.fullGauge),
    gauge: gauge >= offense.fullGauge - 1e-9 ? offense.fullGauge : gauge,
    guardBreak: broken
      ? { remaining: stamina.guardBreak, recoveryDelay: stamina.recoveryDelay }
      : null,
  };
}
