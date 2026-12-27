import { opposite, type Polarity } from '../combat/polarity';

export type EclipseClock = {
  readonly since: number;
  readonly polarity: Polarity;
} & (
  | { readonly phase: 1; readonly patterns: number; readonly baseline: number }
  | { readonly phase: 2; readonly nextFlip: number }
);

export function openEclipse(since: number, hp: number): EclipseClock {
  return { phase: 1, since, polarity: 'white', patterns: 0, baseline: hp };
}

export function advanceEclipse(
  clock: EclipseClock,
  tick: number,
  hp: number,
  maxHp: number,
  completed?: 'pattern' | 'special',
): EclipseClock {
  if (clock.phase === 1) {
    // 체력 경계를 한 번에 넘는 타격은 전환 사유가 겹쳐도 한 번만 반전한다.
    if (hp * 100 <= maxHp * 60)
      return { phase: 2, since: tick, polarity: opposite(clock.polarity), nextFlip: tick + 900 };
    const patterns = clock.patterns + Number(completed === 'pattern');
    if (patterns >= 3 || (clock.baseline - hp) * 5 >= maxHp)
      return { ...clock, patterns: 0, baseline: hp, polarity: opposite(clock.polarity) };
    return completed === 'pattern' ? { ...clock, patterns } : clock;
  }
  const timed = tick >= clock.nextFlip;
  return timed || completed === 'special'
    ? { ...clock, polarity: opposite(clock.polarity), nextFlip: clock.nextFlip + (timed ? 900 : 0) }
    : clock;
}

const waveTicks = [64, 109, 154];

export function ticksUntilWave(clock: EclipseClock, tick: number) {
  if (clock.phase !== 1) return Infinity;
  const age = (tick - clock.since) % 900;
  return (waveTicks.find((at) => at >= age) ?? Infinity) - age;
}

export function eclipseAction(clock: EclipseClock, tick: number) {
  const age = (tick - clock.since) % 900;
  if (clock.phase === 1) {
    if (ticksUntilWave(clock, tick) === 0) return 'wave';
    switch (age) {
      case 185:
      case 463:
      case 860:
        return 'complete';
      case 220:
        return 'flank';
      case 252:
        return 'warn';
      case 294:
        return 'dash';
      case 595:
        return 'summon';
      default:
        return null;
    }
  }
  switch (age) {
    case 160:
    case 250:
      return 'whiteRing';
    case 205:
    case 295:
      return 'blackRing';
    case 350:
      return 'aim';
    case 433:
      return 'homing';
    case 515:
      return 'leap';
    case 575:
      return 'land';
    case 590:
      return 'special';
    case 624:
      return 'warn';
    case 666:
      return 'dash';
    case 725:
      return 'warnAgain';
    default:
      return null;
  }
}
