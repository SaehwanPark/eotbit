import type { Point } from './graph';

export type Side = 'left' | 'right';
export const tidePeriod = 240;
export const beatTicks = 60;
export function beat(age: number) {
  const phase = ((age % tidePeriod) + tidePeriod) % tidePeriod;
  const down: Side | null =
    age < 0 ? null : phase < 60 ? 'left' : phase >= 120 && phase < 180 ? 'right' : null;
  const warning: Side | null = phase >= 180 ? 'left' : phase >= 60 && phase < 120 ? 'right' : null;
  return { phase, down, warning, remaining: beatTicks - (phase % beatTicks) };
}

export const gear = { x: 4, z: -218 };
export const bridge = { start: -12, middle: -24, end: -36 };
export function bridgeLane(p: Point): Side | 'fixed' | null {
  if (p.z > bridge.start || p.z < bridge.end || Math.abs(p.x) > 6) return null;
  if (Object.values(bridge).some((z) => Math.abs(z - p.z) <= 2)) return 'fixed';
  return p.x < 0 ? 'left' : 'right';
}

export function onCauseway(p: Point) {
  return (
    (Math.abs(p.x + 85) <= 2.75 && p.z <= 2.75 && p.z >= -248.75) ||
    (p.x >= -85 && p.x <= 0 && (Math.abs(p.z) <= 2.75 || Math.abs(p.z + 246) <= 2.75))
  );
}

export function clockAngle(age: number) {
  return Math.PI * 2 * (age / 480);
}
export function handTouches(age: number, x: number, z: number) {
  const a = clockAngle(age);
  const along = Math.sin(a) * x - Math.cos(a) * z;
  return (
    age >= 0 && along >= 4 && along <= 22 && Math.abs(Math.cos(a) * x + Math.sin(a) * z) <= 0.53
  );
}

export function ringBell(age: number, second: boolean) {
  return age >= 0 && age % beatTicks === 0 && !(second && age % tidePeriod === 120);
}

export const dryAngle = 1.1;
export function dialSector(x: number, z: number, radius: number) {
  const r = Math.hypot(x, z);
  return r >= 4 && r <= radius && Math.abs(x) >= Math.cos(dryAngle) * r
    ? x < 0
      ? 'left'
      : 'right'
    : null;
}
