import { seconds } from '../shared/units';

export const stamina = {
  initialMax: 100,
  recoveryPerSecond: 38,
  guardRecoveryPerSecond: 8,
  guardBreak: seconds(1),
  recoveryDelay: seconds(0.8),
} as const;

export const timing = {
  just: seconds(0.18),
  aura: seconds(0.3),
  dodgeInvincibility: seconds(0.25),
  freeBeam: seconds(0.5),
  parryStun: seconds(2.5),
  rhythm: seconds(0.2),
  switchCooldown: seconds(0.3),
  inputLifetime: seconds(0.16),
} as const;

export const defense = {
  projectileCost: 6,
  projectileGauge: 16,
  perfectStamina: 5,
  perfectGauge: 32,
  beamCostPerSecond: 28,
  beamGaugePerSecond: 48,
  perfectBeamBonus: 32,
  oppositeDamageScale: 0.55,
  oppositeProjectileCost: 35,
  oppositeBeamCostPerSecond: 70,
  blockChargeCost: 35,
  blockChargeDamageScale: 0.3,
  parryGauge: 15,
} as const;

export const offense = {
  rhythmStamina: 12,
  fullGauge: 100,
  barrageSize: 6,
  meleePower: 4,
  meleeDamageTaken: 0.6,
  missRecovery: seconds(0.4),
} as const;

export const enemyHpScale = 0.8;

export const movement = {
  walkSpeed: 5,
  sprintSpeed: 8,
  sprintCostPerSecond: 12,
  dodgeCost: 20,
  stepDistance: 3.5,
  launch: seconds(0.1),
  freeDashDistance: 4.2,
  stepDuration: seconds(0.3),
  freeDashDuration: seconds(0.45),
  recoveryDelay: seconds(0.35),
} as const;

export const lightAttack = {
  reach: 2.8,
  arcDegrees: 130,
  chainGrace: seconds(0.3),
  profiles: {
    1: {
      startup: seconds(0.1),
      active: seconds(5 / 60),
      recovery: seconds(16 / 60),
      cost: 14,
      power: 20,
    },
    2: {
      startup: seconds(0.1),
      active: seconds(5 / 60),
      recovery: seconds(15 / 60),
      cost: 14,
      power: 24,
    },
    3: {
      startup: seconds(0.15),
      active: seconds(0.1),
      recovery: seconds(0.4),
      cost: 20,
      power: 34,
    },
  },
} as const;

export const hazards = {
  crowdAttackSpacing: seconds(0.75),
  playerRadius: 0.45,
  playerHeight: 1.1,
  projectileRadius: 0.38,
  projectileSpeed: 12,
  projectileDamage: 20,
  tidePauseTicks: 42,
  beamRadius: 0.8,
  beamDamagePerSecond: 42,
  beamWarning: seconds(1.1),
  chargeDamage: 30,
  chargeSpeed: 24,
  chargeRadius: 0.78,
} as const;

export const release = {
  projectilePower: 20,
  projectileSpeed: 22,
  barrageCast: seconds(0.2),
  slashWindup: seconds(0.15),
  slashDuration: seconds(0.15),
  hitRecovery: seconds(0.2),
  slashRadius: 0.82,
  slashReach: 2.85,
  slashHalfAngle: Math.PI * 0.38,
  poiseDamage: 100,
  stagger: seconds(1.25),
} as const;

// 평지 도약의 1.5m까지는 기존 강인도 피해를 유지한다.
export function plungePoise(drop: number) {
  return 18 + Math.min(12, Math.max(0, drop - 1.5) * 6);
}
