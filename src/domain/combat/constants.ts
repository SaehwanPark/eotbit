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
  projectileGauge: 8,
  perfectStamina: 5,
  perfectGauge: 16,
  beamCostPerSecond: 28,
  beamGaugePerSecond: 24,
  perfectBeamBonus: 16,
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
  meleePower: 2,
  meleeDamageTaken: 0.6,
  missRecovery: seconds(0.4),
} as const;
