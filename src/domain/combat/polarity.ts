export type Polarity = 'black' | 'white';

export function opposite(color: Polarity): Polarity {
  return color === 'white' ? 'black' : 'white';
}

export function damageScale(
  saber: Polarity,
  target: Polarity,
  oppositeBonus = 0,
  multiplier = 1,
): number {
  if (saber === target) return 1;
  return Math.min(3, 2 + Math.max(0, oppositeBonus)) * multiplier;
}
