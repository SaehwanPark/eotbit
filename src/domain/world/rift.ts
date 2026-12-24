import type { Point, Site } from './graph';

export const incline = -138;
export const gradient = 0.175;
export const sealZ = -190;
export const mirror = [
  { x: -3, z: -184, color: 'white' },
  { x: 3, z: -184, color: 'black' },
] as const;

export function riftZone(p: Point) {
  return p.z > -103 ? 'shadow' : p.z > -178 ? 'slope' : p.z > -315 ? 'ruins' : 'plain';
}
export function riftHeight(z: number) {
  return gradient * Math.min(32, Math.max(0, -148 - z));
}
export function riftSite(s: Site) {
  const z = s.z - (s.id >= 4 ? 100 : 0);
  return { ...s, z, elevation: riftHeight(z) };
}
