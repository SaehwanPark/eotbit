import type { Polarity } from '../combat/polarity';
import type { Point } from '../world/graph';
import type { Fissure } from '../world/gorge';

export const lineOffsets = [-1.62, 0, 1.62] as const;
export const mirrorGlyphs = ['◇', '△', '○'] as const;
export function reflectionGlyph(sigil: number, copy: number) {
  return (sigil + copy) % mirrorGlyphs.length;
}
export const rulerPatterns = {
  2: '역색 사격',
  3: '순차 균열',
  4: '거울 재전환',
  5: '무음 역회전',
  6: '착지 교차 사격',
} as const;
export const rulerCycles = { 2: 720, 3: 600, 4: 600, 5: 480, 6: 540 } as const;

// 첫 줄을 넘은 곳에 두 번째 줄이 들어온다. 이후 다시 중앙을 비운다.
export function cracksAt(p: Point, angle: number, tick: number): Fissure[] {
  const line = (phase: number, side: number) => ({
    x: p.x + 3.3 * side * Math.cos(angle),
    z: p.z + 3.3 * side * Math.sin(angle),
    angle,
    at: tick + 88 * phase,
    order: phase,
  });
  return [line(1, 0), line(2, -1), line(2, 1), line(3, 0)];
}

export type FiringLine = Point & { angle: number; color: Polarity; at: number };
export function crossAt(p: Point, angle: number, at: number): FiringLine[] {
  return ([-1, 1] as const).map((side) => {
    const a = angle + (side * Math.PI) / 4;
    return {
      x: p.x - Math.sin(a) * 9,
      z: p.z + Math.cos(a) * 9,
      angle: a,
      at,
      color: side < 0 ? 'white' : 'black',
    };
  });
}

export const rulerRush = { 2: 478, 3: 383, 4: 378, 5: 307, 6: 314 } as const;

export function riftCue(age: number) {
  if (age <= 88) return '균열 Ⅰ  ·  중앙에서 옆으로';
  if (age <= 176) return '균열 Ⅱ  ·  두 줄 사이로';
  if (age <= 264) return '균열 Ⅲ  ·  다시 옆으로';
  return '';
}
