import { BufferGeometry, Float32BufferAttribute } from 'three';
import { mulberry32 } from '../../../domain/shared/prng';
import { exposed, lay, type Corner } from './joints';
import { bedding, courseWeight, dial, grade, onset, paving, stepRadius } from './banks';
import { centreZ, noiseField, ramp } from './range';
import type { Terrain } from '../../../domain/world/terrain';

import type { Fragment } from './remains';
import { gravel } from './gravel';
import type { FlagBed } from './roots';

// Height above the cut bed and stone value, from the worn path inwards.
function tierFinish(dressed: boolean, radius: number, noise: number) {
  if (!dressed) return { raised: 0, stone: 0.694 };
  if (radius > stepRadius) return { raised: 0.003, stone: 0.683 + 0.194 * noise };
  if (radius > dial) return { raised: 0.013, stone: 0.851 + 0.194 * noise };
  if (radius > 1.556) return { raised: 0.019 + 0.004 * noise, stone: 0.927 + 0.504 * noise };
  return { raised: 0.009, stone: 0.89 };
}

export function flags(terrain: Terrain, bed: FlagBed, chips: Fragment[]) {
  const scatter = gravel(terrain, chips);
  const layers = noiseField(60121);
  const fissures: number[] = [];
  const next = mulberry32(81416);
  const warp = noiseField(12015),
    tilt = noiseField(9874);
  const positions: number[] = [],
    normals: number[] = [],
    uv: number[] = [],
    colors: number[] = [],
    faces: number[] = [];
  const body = (x: number, z: number) =>
    0.0044 * tilt(x * 0.681, z * 0.681) + 0.00212 * warp(x * 3.111, z * 3.111);
  function block(loop: Corner[], dressed: boolean) {
    const n = loop.length;
    if (n < 4) return;
    const cx = loop.reduce((s, p) => s + p.x, 0) / n,
      cz = loop.reduce((s, p) => s + p.z, 0) / n;
    const course = dressed ? 0 : courseWeight(cx, cz);
    const wear = dressed ? 0 : exposed(cx, cz) * (1 - 0.68 * course);
    const ridge = wear * layers(cx * 0.376 + cz * 0.48, cz * 0.81);
    const gap = paving(cx, cz);
    const grass = dressed ? 0 : ramp(-1.53, 1.77, gap);
    const age = ramp(-3.41, 0.33, gap) * (0.446 + 0.554 * tilt(cx * 0.7, cz * 0.74));
    const cover = ramp(2.019, -0.739, gap) * onset(cz);
    if ((next() > cover && !dressed) || Math.abs(cx) > 21.58) return;
    const slab = grade(terrain, cx, cz);
    const noise = next();
    const rough = dressed ? 0.064 : 0.168 - 0.095 * course + 0.47 * grass;
    const offset = (dressed ? 0.0031 : (noise - 0.54) * 0.0093) + grass * next() * 0.023;
    const lean = (next() - 0.5) * rough * 0.119 + ridge * 0.014;
    const fall = (next() - 0.5) * rough * 0.15;
    const s = next(),
      t = next();
    const radius = Math.hypot(cx, cz - centreZ);
    const ashlar = dressed && radius > 1.556;
    const tier = dressed && radius > dial;
    const { raised, stone } = tierFinish(dressed, radius, noise);
    // Closely bedded, weathered grey stone. Keep broad variations in
    // the quarry grain, with less colour noise from one flag to the next.
    const vein = layers(cx * 0.124 + cz * 0.085, cz * 0.194);
    const pigment = stone + (0.412 - 0.22 * course) * next() + course * (0.33 + 0.112 * vein);
    const hue = (next() - 0.5) * (1 - 0.61 * course) + 0.18 * course;
    const red = pigment * (1 + 0.187 * hue),
      blue = pigment * (1 - 0.197 * hue);
    const border = dressed
      ? 0.028
      : (0.011 + noise * 0.028) * (1 - 0.83 * wear) +
        0.084 * grass +
        0.214 * Math.max(age, 0) ** 1.53;
    const vary = (d: number) => ramp(2.066, 3.403, d);
    function vertex(
      x: number,
      z: number,
      dy: number,
      shade: number,
      dx: number,
      dz: number,
      near = 0,
    ) {
      const h =
        offset + body(x, z) + lean * (x - cx) + fall * (z - cz) + (noise - 0.56) * 0.021 * wear;
      fissures.push(near * (ashlar ? 0.59 * noise + 0.161 : wear));
      const surface = grass > 0 ? grade(terrain, x, z) : slab;
      positions.push(x, surface + h + raised + dy - (dressed ? 0 : bedding(x, z)), z);
      const scale = 1 / Math.hypot(dx - lean, 1, dz - fall);
      normals.push((dx - lean) * scale, scale, (dz - fall) * scale);
      // Carry the grain down the dressed edge instead of stretching
      // the last row of texels over the vertical return.
      const drop = dressed ? Math.max(0, -dy - 0.008) : 0;
      uv.push((x + drop * dx * scale) / 3.072 + s, -(z + drop * dz * scale) / 3.072 + t);
      const value = ashlar && dy < -0.009 ? 0.48 * shade : shade;
      colors.push(red * value, pigment * value, blue * value);
      return positions.length / 3 - 1;
    }
    const center = vertex(cx, cz, 0, 1, 0, 0);
    const edge = loop.map(({ x, z }) => {
      const r = Math.hypot(x, z - centreZ);
      const amount = tier ? 0.27 : vary(r) * (1 - 0.45 * course);
      // Make room for the gutter by easing only the existing cut ends
      // outwards. Preserve the set of stones and every unrelated joint.
      if (!dressed && r < dial + 0.84) {
        const out =
          ((0.119 + 0.049 * layers(2.16 * x, 2.46 * z)) * ramp(dial + 0.84, dial, r)) /
          Math.max(0.001, r);
        x += out * x;
        z += out * (z - centreZ);
      }
      const X = (0.064 * warp(x * 1.36, z * 1.47) + 0.021 * tilt(x * 5.612, z * 5.332)) * amount;
      const Z = (0.056 * tilt(x * 1.78, z * 1.71) + 0.0111 * warp(x * 4.71, z * 4.56)) * amount;
      const seam = layers(x * 7.68, z * 9.1) * 0.019 * wear;
      return { x: x + X + seam, z: z + Z + seam * 0.718 };
    });
    // A chipped rim with a burnished bevel, a dark lower lip and a
    // deeper return into the matrix. The broad face remains walkable.
    const levels = [
      [0.58, 0.0, 1, 0],
      [0.951, -0.001, 0.992, 0.046],
      [0.965, -0.003, 0.917, 0.29],
      [0.992, -0.012, 0.688, 1.94],
      [1, -0.132, 0.209, 12],
    ] as const;
    const rim: Corner[] = [];
    const chipped = edge.map(({ x, z }) => {
      const pocket = ramp(
        0.176,
        0.819,
        layers(x * 2.1, z * 3.748) + 0.47 * layers(x * 6.18, z * 5.182),
      );
      // A slate can lie slightly over its neighbour. A few cm farther
      // along, water has prised a piece off the very same edge.
      return (
        next() ** 3 *
          (ashlar
            ? 0.024 + 0.121 * pocket
            : dressed
              ? 0.014
              : 0.077 - 0.045 * course + grass * 0.098) +
        wear * (pocket * 0.194 - 0.022 - 0.019 * noise)
      );
    });
    for (let j = 0; j < levels.length; j++) {
      const [r, dy, shade, slope] = levels[j]!;
      const first = positions.length / 3;
      for (let i = 0; i < n; i++) {
        const p = edge[i]!,
          a = edge[(i + n - 1) % n]!,
          b = edge[(i + 1) % n]!;
        const u = b.z - a.z,
          v = a.x - b.x;
        const scale = slope / Math.max(0.0001, Math.hypot(u, v));
        const worn = chipped[i]!;
        const reach = (1 - border - worn) * r;
        const x = cx + (p.x - cx) * reach,
          z = cz + (p.z - cz) * reach;
        if (j === levels.length - 1) {
          rim.push({ x, z });
          const open = ramp(0.008, 0.189, worn + border) + grass * 0.4;
          if (wear > 0 && open > 0.027) scatter(x, z, wear, open, Math.atan2(-u, v));
        }
        const index = vertex(
          x,
          z,
          dy - worn * 0.083 * r ** 9,
          shade,
          u * scale,
          v * scale,
          j === 0 ? 0.251 : j === 1 ? 0.893 : 1,
        );
        const k = i + 1 === n ? first : index + 1;
        if (j === 0) faces.push(center, k, index);
        else faces.push(index - n, k - n, index, index, k - n, k);
      }
    }
    bed.trace(rim);
  }
  lay(block);
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setAttribute('cleft', new Float32BufferAttribute(fissures, 1));
  g.setAttribute('color', new Float32BufferAttribute(colors, 3));
  g.setIndex(faces);
  return g;
}
