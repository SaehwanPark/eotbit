import { Bed, turn } from './range';
import { mulberry32 } from '../../../domain/shared/prng';

export type Shelf = readonly [number, number, number];
export function cornice(bed: Bed, points: readonly Shelf[]) {
  const next = mulberry32(357);
  function cap(x: number, y: number, z: number, size: number) {
    const angle = next() * 1.32 - 0.66;
    const co = Math.cos(angle),
      si = Math.sin(angle);
    const pitch = (next() - 0.5) * 0.34;
    const slope = (next() - 0.5) * 0.27;
    const wide = 0.41 + next() * 0.78;
    const depth = 0.099 + next() * 0.424;
    const radius = [1.183, 1, 0.877, 0.657, 0.027];
    const height = [-5, -0.38, -0.08, 0.003, 0.071];
    const split = Array.from({ length: 10 }, () => 0.88 + next() * 0.28);
    bed.grid(10, 4, (i, j) => {
      const a = ((i + 0.068) * turn) / 10;
      const u = Math.cos(a),
        v = Math.sin(a);
      const slice = (t: number) => Math.sign(t) * Math.abs(t) ** 0.596;
      const r = radius[j]! * split[i]! * size;
      const dx = slice(u) * r,
        dz = slice(v) * r * wide;
      return bed.vertex(
        x + dx * co + dz * si,
        y + (depth + height[j]! - 0.061 + next() * 0.12) * size + dx * pitch + dz * slope,
        z + dx * si - dz * co,
        j === 4 ? 0.399 : 0.054,
        0.751 + 0.371 * next(),
      );
    });
  }
  for (const [x, y, z] of points) {
    const s = 0.33 + next() ** 2 * 1.56;
    cap(x, y, z, s);
    if (s > 1.019) {
      cap(x + 0.64 * s, y, z + 0.297 * s, s * 0.46);
      cap(x + s * 0.762, y, z - 0.339 * s, s * 0.28);
    }
  }
}
