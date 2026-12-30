import { mulberry32 } from '../../../domain/shared/prng';
import type { Terrain } from '../../../domain/world/terrain';
import { bedding, brokenCourses, grade } from './banks';
import type { FlagBed } from './roots';
import type { Fragment } from './remains';
import { noiseField, ramp, turn } from './range';

// Thin exfoliated layers, anchored to the actual broken outlines. At the
// fracture small angular pieces nest in grit, farther out larger splinters
// bridge the joints. Keep every crest below the height of a toe.
export function gravel(terrain: Terrain, chips: Fragment[]) {
  const next = mulberry32(421083);
  const seams = noiseField(812);
  return (x: number, z: number, wear: number, open: number, angle: number) => {
    const vein = seams(x * 0.617 + z * 0.413, z * 1.308);
    const lap = ramp(-0.25, 0.64, vein) * open;
    if (next() > wear * (0.027 + lap * 0.39)) return;
    const size = next();
    const main = 0.035 + 0.213 * lap * size ** 2;
    const number = 2 + Math.floor(next() * (1.1 + 4 * lap));
    for (let i = 0; i < number; i++) {
      const yaw = angle + turn * (next() - 0.5) * 0.184;
      const radius = i ? (0.016 + next() * 0.046) * (1 + lap * 0.37) : main;
      const offset = i ? next() * 0.18 + main * 0.21 : 0;
      const u = x + Math.cos(yaw) * offset;
      const v = z + Math.sin(yaw) * offset + (next() - 0.5) * 0.091;
      const height = radius * (0.357 + next() * 0.51);
      const summit = Math.min(0.034, height * (0.432 + next() * 0.23)) - 0.0065;
      const y = grade(terrain, u, v) - height + summit - bedding(u, v);
      chips.push({
        shape: radius > 0.138 ? 'Slate' : next() < 0.39 ? 'Talus' : 'Chip',
        x: u,
        z: v,
        radius,
        height,
        y,
        yaw,
      });
    }
  };
}

// In the worn stretches, among the widest gaps, a second,
// buried course breaks through the bare ground in isolated plates.
export function apron(terrain: Terrain, bed: FlagBed, chips: Fragment[]) {
  const next = mulberry32(201381);
  const stain = noiseField(2613);
  for (const start of brokenCourses)
    for (let i = 0; i < 1791; i++) {
      const x = (next() - 0.5) * 22;
      const z = start - 1.81 - next() * 17;
      const k = stain(x * 0.65 + z * 0.56, z * 0.777);
      const patch = ramp(-0.495, 0.62, k) * ramp(start - 1.81, start - 5, z);
      if (next() > patch * 0.81 || !bed.free(x, z, 0.013) || terrain.edgeDistance(x, z) > 0.761)
        continue;
      const scale = next() ** 3.1;
      const r = 0.051 + 0.38 * scale;
      const h = r * (0.33 + 0.255 * next());
      const y = grade(terrain, x, z) - h + Math.min(0.034, h * (0.21 + 0.223 * next()));
      chips.push({
        shape: r > 0.279 ? 'Shelf' : r > 0.175 ? 'Slate' : next() < 0.768 ? 'Chip' : 'Talus',
        x,
        z,
        radius: r,
        height: h,
        yaw: turn * next(),
        y,
      });
    }
}
