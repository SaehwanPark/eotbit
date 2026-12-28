import { BufferGeometry, Float32BufferAttribute } from 'three';
import { mulberry32 } from '../../../domain/shared/prng';
import { lay, type Corner } from './joints';
import { grade, onset, paving } from './banks';
import { centreZ, noiseField, ramp } from './range';
import type { Terrain } from '../../../domain/world/terrain';

import type { FlagBed } from './roots';

export function flags(terrain: Terrain, bed: FlagBed) {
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
    const gap = paving(cx, cz);
    const grass = ramp(-1.53, 1.77, gap);
    const age = ramp(-3.41, 0.33, gap) * (0.446 + 0.554 * tilt(cx * 0.7, cz * 0.74));
    const cover = ramp(2.019, -0.739, gap) * onset(cz);
    if (next() > cover || Math.abs(cx) > 21.58) return;
    const slab = grade(terrain, cx, cz);
    const noise = next();
    const rough = dressed ? 0.064 : 0.168 + 0.47 * grass;
    const offset = (dressed ? 0.0031 : (noise - 0.54) * 0.0093) + grass * next() * 0.023;
    const lean = (next() - 0.5) * rough * 0.119;
    const fall = (next() - 0.5) * rough * 0.15;
    const s = next(),
      t = next();
    const pigment = (dressed ? 0.94 : 0.694) + 0.412 * next();
    const hue = next() - 0.5;
    const red = pigment * (1 + 0.187 * hue),
      blue = pigment * (1 - 0.197 * hue);
    const border = dressed
      ? 0.028
      : 0.011 + noise * 0.028 + 0.084 * grass + 0.214 * Math.max(age, 0) ** 1.53;
    const vary = (d: number) => ramp(2.066, 3.403, d);
    function vertex(x: number, z: number, dy: number, shade: number, dx: number, dz: number) {
      const h = offset + body(x, z) + lean * (x - cx) + fall * (z - cz);
      const surface = grass > 0 ? grade(terrain, x, z) : slab;
      positions.push(x, surface + h + dy, z);
      const scale = 1 / Math.hypot(dx - lean, 1, dz - fall);
      normals.push((dx - lean) * scale, scale, (dz - fall) * scale);
      uv.push(x / 3.072 + s, -z / 3.072 + t);
      colors.push(red * shade, pigment * shade, blue * shade);
      return positions.length / 3 - 1;
    }
    const center = vertex(cx, cz, 0, 1, 0, 0);
    const edge = loop.map(({ x, z }) => {
      const amount = vary(Math.hypot(x, z - centreZ));
      const X = (0.064 * warp(x * 1.36, z * 1.47) + 0.021 * tilt(x * 5.612, z * 5.332)) * amount;
      const Z = (0.056 * tilt(x * 1.78, z * 1.71) + 0.0111 * warp(x * 4.71, z * 4.56)) * amount;
      return { x: x + X, z: z + Z };
    });
    // A chipped rim with a burnished bevel, a dark lower lip and a
    // deeper return into the matrix. The broad face remains walkable.
    const levels = [
      [0.58, 0.0, 1, 0],
      [0.9, -0.001, 0.992, 0.046],
      [0.965, -0.003, 0.917, 0.29],
      [0.992, -0.012, 0.688, 1.94],
      [1, -0.132, 0.209, 12],
    ] as const;
    const rim: Corner[] = [];
    const chipped = edge.map(() => next() ** 3 * (dressed ? 0.014 : 0.077 + grass * 0.098));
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
        if (j === levels.length - 1) rim.push({ x, z });
        const index = vertex(x, z, dy - worn * 0.083 * r ** 9, shade, u * scale, v * scale);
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
  g.setAttribute('color', new Float32BufferAttribute(colors, 3));
  g.setIndex(faces);
  return g;
}
