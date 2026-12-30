// Lay real, irregular flagstones around a three-course flush dial.
// Coordinates here are X and Z, increasing clockwise from +X.
import { mulberry32 } from '../../../domain/shared/prng';
import { courseWeight, dial, north, paving, plinth, south, stepRadius } from './banks';
import { centreZ, noiseField, ramp, turn } from './range';

export type Corner = { x: number; z: number };
type Flag = (loop: Corner[], dressed: boolean) => void;
// Direction of the exposed bedding. The surviving dressed centre is
// surrounded by a broken apron. At the old wall more of the bed shows.
export const exposed = (x: number, z: number) =>
  ramp(-225, -212, z) *
  ramp(south - 1, south - 14, z) *
  ramp(dial + 0.05, dial + 0.98, Math.hypot(x, z - centreZ));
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

function fitted(stamp: Flag, outer: boolean) {
  const point = (radius: number, t: number) =>
    origin(radius * Math.cos(t), centreZ + radius * Math.sin(t));
  if (!outer)
    stamp(
      Array.from({ length: 42 }, (_, i) => point(0.536, (i * turn) / 42)),
      true,
    );
  const courses = outer
    ? ([
        [dial + 0.118, stepRadius, 18, 0.09],
        [stepRadius + 0.124, plinth, 26, turn / 4],
      ] as const)
    : ([
        // Align the two facing joints with the split in the stone above.
        // Stagger the middle course so the break cannot read as a ray.
        [0.536, 1.037, 9, turn / 4],
        [1.037, 1.556, 14, -0.153],
        [1.556, dial, 21, turn / 4],
      ] as const);
  for (const [r0, r1, count, yaw] of courses) {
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
  fitted(stamp, false);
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
    return Array.from({ length: width }, (_, i) => {
      const x = (i - 23) * 1.132;
      const course = courseWeight(x, north + gap * (j - 3));
      // Let the long edges open out to either side of the entrance.
      // A little drift breaks the courses before they form straight rails.
      const sweep = 0.073 * Math.abs(x) + 0.16 * Math.sin(0.62 * x + 0.81 * j);
      return origin(
        (i - 23 + shift * (1 - 0.45 * course) + (0.837 - 0.33 * course) * (next() - 0.5)) * 1.132,
        north + gap * (j - 3 + (0.838 - 0.48 * course) * (next() - 0.5)) + course * sweep,
      );
    });
  });
  const joint = noiseField(619);
  const skip = mulberry32(8523);
  const buried = seeds.map((row, j) =>
    row.map(({ x, z }, i) => {
      // Remove centres in transverse runs to uncover longer slabs while
      // keeping at least one centre in each two by two group.
      const reach = ramp(-142, -63, z);
      const grain = joint(x * 0.194, z * 0.528);
      const gap =
        exposed(x, z) *
        (0.37 + 0.363 * grain + reach * (0.086 + 0.172 * joint(x * 0.073, z * 0.173)));
      const loose = (j % 2 === 1 || i % 2 === 1) && skip() < gap;
      const course = courseWeight(x, z);
      if (course < 0.5 + 0.33 * grain) return loose;
      // Stagger the headers; occasionally leave a short repair in a run.
      return (i + j) % 2 === 1 && grain < 0.55;
    }),
  );
  for (let j = 2; j < rows - 2; j++)
    for (let i = 2; i < width - 2; i++) {
      const { x, z } = seeds[j]![i]!;
      const radius = Math.hypot(x, z - centreZ);
      if (buried[j]![i] || z < north + 2 || z > south - 2 || radius < dial || paving(x, z) > 2.3)
        continue;
      let p = [
        origin(x - 3, z - 3),
        origin(x + 3, z - 3),
        origin(x + 3, z + 3),
        origin(x - 3, z + 3),
      ];
      const radiusCells = exposed(x, z) > 0 ? 4 : 2;
      for (let b = Math.max(j - radiusCells, 0); b <= Math.min(rows - 1, j + radiusCells); b++)
        for (
          let a = Math.max(i - radiusCells, 0);
          a <= Math.min(seeds[j]!.length - 1, i + radiusCells);
          a++
        ) {
          const other = seeds[b]![a]!;
          const u = other.x - x,
            v = other.z - z;
          if (
            buried[b]![a] ||
            (i === a && j === b) ||
            Math.hypot(other.x, other.z - centreZ) < dial
          )
            continue;
          // A weighted cut along the grain gives long flagstones and
          // smaller infill. Both sides of every joint use the same line.
          const strength = wear[j]![i]! - wear[b]![a]!;
          const fault = exposed((x + other.x) / 2, (z + other.z) / 2);
          const drift =
            0.19 *
            ramp(-146, -95, (z + other.z) * 0.5) *
            joint((x + other.x) * 0.028, (z + other.z) * 0.052);
          const course = courseWeight((x + other.x) / 2, (z + other.z) / 2);
          const skew =
            (0.061 + 0.059 * fault + drift) * (1 - course) -
            0.062 * course * Math.sign(x + other.x);
          const across = (0.724 - 0.273 * fault - 0.241 * course) * u + skew * v,
            along = v + skew * u;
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
      const wearAt = exposed(x, z);
      const split = 0.284 + wearAt * (0.103 + 0.318 * joint(x * 0.588, z * 0.237));
      if (next() < split * (1 - 0.73 * courseWeight(x, z)) && radius > dial + 1.24) {
        const angle = next() * turn,
          u = Math.cos(angle),
          v = Math.sin(angle);
        const d = x * u + z * v + (next() - 0.5) * 0.48;
        stamp(contour(keep(p, u, v, d)), false);
        stamp(contour(keep(p, -u, -v, -d)), false);
      } else stamp(contour(p), false);
    }
  // Finish after the worn paving so its seeded cuts are unchanged.
  fitted(stamp, true);
}
