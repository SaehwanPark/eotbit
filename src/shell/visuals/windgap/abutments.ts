import { mulberry32 } from '../../../domain/shared/prng';
import { walkMargin } from '../../../domain/world/connections';
import type { Terrain } from '../../../domain/world/terrain';
import { Bed, noiseField, ramp, turn } from './range';

// The detour cuts a second chasm through the first ridge. Keep a steep
// fractured edge under both lips of that chasm. Use the actual fork for
// this seed rather than an idealised two-dimensional silhouette.
export function abutments(bed: Bed, terrain: Terrain) {
  const next = mulberry32(72821);
  const split = noiseField(1622);
  const cut = (v: number) => Math.sign(v) * Math.abs(v) ** 0.56;
  const strata = [
    [-19, 0.98],
    [-9, 0.974],
    [-4.25, 0.871],
    [-3.28, 0.852],
    [-2.86, 0.75],
    [-2.63, 0.807],
    [-1.03, 0.77],
    [-0.31, 0.714],
    [-0.07, 0.643],
    [0, 0.45],
    [0, 0],
  ] as const;
  const width = 13;
  for (let v = -141; v < -37; v += 1.61) {
    for (let u = 5; u < 80; u += 1.81) {
      const x = u + next() * 1.32,
        z = v + next() * 1.29;
      const edge = terrain.edgeDistance(x, z);
      if (edge < 3.1 || edge > 11.6 || next() < 0.28) continue;
      const shoulder = split(0.198 * x, 0.173 * z);
      const exposure = 0.57 + 0.42 * shoulder + 0.41 * next();
      const top = -0.27 - 1.23 * (1.26 - exposure) - ramp(5.1, 11.6, edge) * 6.84;
      // The whole footprint is contained in a disc whose radius accounts
      // for the two unit gradients of the interpolated distance field.
      const radius = Math.min(4.15, (edge - walkMargin - 0.05) / Math.SQRT2);
      const yaw = 0.443 + 0.436 * shoulder;
      const cos = Math.cos(yaw),
        sin = Math.sin(yaw);
      const joints = Array.from({ length: width }, () => 0.744 + next() * 0.245);
      const bedding = 0.65 + next() * 0.55;
      bed.grid(width, strata.length - 1, (i, j) => {
        const angle = (turn * i) / width;
        const [layer, size] = strata[j]!;
        const block = radius * size * joints[i]! * 0.826;
        const a = cut(Math.cos(angle)) * block,
          b = cut(Math.sin(angle)) * block;
        const lift = -0.21 * a + 0.09 * b + size * 0.244 * split(3.4 * x + a, 7.8 * z + b);
        const h = Math.min(-0.085, top + lift + layer * bedding);
        const shade =
          (0.649 + 0.323 * next()) * (j === 4 ? 0.48 : 1) * (0.73 + 0.27 * ramp(-12, -2, h));
        return bed.vertex(
          x + a * cos - b * sin,
          h,
          z - a * sin - b * cos,
          j >= 8 ? 0.462 : 0.019,
          shade,
        );
      });
    }
  }
}
