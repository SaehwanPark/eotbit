import { hazards } from '../combat/constants';
import type { Polarity } from '../combat/polarity';

export interface MonolithClock {
  readonly phase: 1 | 2;
  readonly since: number;
}

export function advanceMonolith(
  clock: MonolithClock,
  tick: number,
  hp: number,
  maxHp: number,
): MonolithClock {
  if (clock.phase === 1 && hp * 100 <= maxHp * 55) return { phase: 2, since: tick };
  return clock;
}

export function monolithColor(clock: MonolithClock, tick: number): Polarity {
  if (clock.phase === 1) return 'white';
  return Math.floor((tick - clock.since) / 1080) % 2 === 0 ? 'black' : 'white';
}

const warningTicks = Math.round(hazards.beamWarning * 60);
export function monolithAction(clock: MonolithClock, tick: number) {
  const second = clock.phase === 2;
  const age = (tick - clock.since) % (second ? 540 : 600);
  if (!second && (age === 45 || age === 92 || age === 139)) return 'fan';
  // 직전 패링의 2.5초 그로기가 끝난 다음에만 충격파를 내보낸다.
  if (second && age === 160) return 'shock';
  if (second && (age === 198 || age === 231)) return 'cross';
  const aim = second ? 263 : 186;
  const rush = aim + warningTicks + beamDuration(clock);
  if (age === aim) return 'aim';
  if (age === rush - 30) return 'warn';
  if (age === rush) return 'rush';
  return null;
}

export function beamDuration(clock: MonolithClock) {
  return clock.phase === 1 ? 132 : 90;
}
