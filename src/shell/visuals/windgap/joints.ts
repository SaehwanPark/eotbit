// Lay real, irregular flagstones around a three-course flush dial.
// Coordinates here are X and Z, increasing clockwise from +X.
import { mulberry32 } from '../../../domain/shared/prng';
import { dial, north, paving, south } from './banks';
import { centreZ, turn } from './range';

export type Corner = { x: number; z: number };
type Flag = (loop: Corner[], dressed: boolean) => void;
const origin = (x: number, z: number) => ({ x, z });

function keep(poly: Corner[], u: number, v: number, w: number) {
  const out: Corner[] = [];
  for (let j = 0; j < poly.length; j++) {
    const a = poly[j]!,
      b = poly[(j + 1) % poly.length]!;
    const da = a.x * u + a.z * v - w,
      db = b.x * u + b.z * v - w;
    if (da < 0) out.push(a);
    if (da < 0 !== db < 0) {
      const t = da / (da - db);
      out.push(origin(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t));
    }
  }
  return out;
}

function contour(poly: Corner[]) {
  const out: Corner[] = [];
  for (let j = 0; j < poly.length; j++) {
    const a = poly[j]!,
      b = poly[(j + 1) % poly.length]!;
    const length = Math.hypot(a.x - b.x, a.z - b.z);
    if (length < 0.013) continue;
    const count = Math.ceil(length / 0.126);
    for (let k = 0; k < count; k++) {
      out.push(origin(a.x + ((b.x - a.x) * k) / count, a.z + ((b.z - a.z) * k) / count));
    }
  }
  return out;
}

function fitted(stamp: Flag) {
  const point = (radius: number, t: number) =>
    origin(radius * Math.cos(t), centreZ + radius * Math.sin(t));
  stamp(
    Array.from({ length: 42 }, (_, i) => point(0.536, (i * turn) / 42)),
    true,
  );
  for (const [r0, r1, count, yaw] of [
    [0.536, 1.037, 9, 0.24],
    [1.037, 1.556, 14, -0.153],
    [1.556, dial, 21, 0.06],
  ] as const) {
    for (let i = 0; i < count; i++) {
      const a0 = yaw + (turn * i) / count,
        a1 = yaw + (turn * (i + 1)) / count;
      const loop: Corner[] = [];
      for (let j = 0; j < 4; j++) loop.push(point(r0 + ((r1 - r0) * j) / 4, a0));
      for (let j = 0; j < 9; j++) loop.push(point(r1, a0 + ((a1 - a0) * j) / 9));
      for (let j = 0; j < 4; j++) loop.push(point(r1 - ((r1 - r0) * j) / 4, a1));
      for (let j = 0; j < 9; j++) loop.push(point(r0, a1 - ((a1 - a0) * j) / 9));
      stamp(loop, true);
    }
  }
}

export function lay(stamp: Flag) {
  fitted(stamp);
  const next = mulberry32(274614);
  const gap = 0.863;
  const rows = Math.ceil((south - north) / gap) + 6;
  const width = 47;
  const scale = mulberry32(29196);
  const wear = Array.from({ length: rows }, () =>
    Array.from({ length: width }, () => 0.232 * (scale() - 0.5)),
  );
  const seeds = Array.from({ length: rows }, (_, j) => {
    const shift = 0.547 * next();
    return Array.from({ length: width }, (_, i) =>
      origin(
        (i - 23 + shift + 0.837 * (next() - 0.5)) * 1.132,
        north + gap * (j - 3 + 0.838 * (next() - 0.5)),
      ),
    );
  });
  for (let j = 2; j < rows - 2; j++)
    for (let i = 2; i < width - 2; i++) {
      const { x, z } = seeds[j]![i]!;
      const radius = Math.hypot(x, z - centreZ);
      if (z < north + 2 || z > south - 2 || radius < dial || paving(x, z) > 2.3) continue;
      let p = [
        origin(x - 2, z - 2),
        origin(x + 2, z - 2),
        origin(x + 2, z + 2),
        origin(x - 2, z + 2),
      ];
      for (let b = j - 2; b <= j + 2; b++)
        for (let a = i - 2; a <= i + 2; a++) {
          const other = seeds[b]![a]!;
          const u = other.x - x,
            v = other.z - z;
          if ((i === a && j === b) || Math.hypot(other.x, other.z - centreZ) < dial) continue;
          // A weighted cut along the grain gives long flagstones and
          // smaller infill. Both sides of every joint use the same line.
          const strength = wear[j]![i]! - wear[b]![a]!;
          const across = 0.724 * u + 0.061 * v,
            along = v + 0.061 * u;
          p = keep(
            p,
            across,
            along,
            across * x + along * z + (across * u + along * v + strength) / 2,
          );
        }
      if (radius < dial + 1.8)
        p = keep(p, -x, centreZ - z, -radius * dial + (centreZ - z) * centreZ);
      if (p.length < 3) continue;
      if (next() < 0.284 && radius > dial + 1.24) {
        const angle = next() * turn,
          u = Math.cos(angle),
          v = Math.sin(angle);
        const d = x * u + z * v + (next() - 0.5) * 0.48;
        stamp(contour(keep(p, u, v, d)), false);
        stamp(contour(keep(p, -u, -v, -d)), false);
      } else stamp(contour(p), false);
    }
}
