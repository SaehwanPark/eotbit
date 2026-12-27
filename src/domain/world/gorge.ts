import type { Polarity } from '../combat/polarity';
import type { Point } from './graph';

export const releaseLightTicks = 120;

export function sight(color: Polarity, tick: number, absorb: number, release: number) {
  if (tick - release < releaseLightTicks) return 52;
  const radius = color === 'white' ? 9 : 4;
  return radius + Math.max(0, 1 - (tick - absorb) / 54) * 6;
}
export type Fissure = Point & { angle: number; at: number; order?: number };
export function intersectsCrack(crack: Fissure, p: Point) {
  const x = p.x - crack.x,
    z = p.z - crack.z;
  return (
    Math.abs(x * Math.cos(crack.angle) + z * Math.sin(crack.angle)) <= 0.86 &&
    Math.abs(x * Math.sin(crack.angle) - z * Math.cos(crack.angle)) <= 24
  );
}
