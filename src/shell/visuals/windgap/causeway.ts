import { mulberry32 } from '../../../domain/shared/prng';
import type { Terrain } from '../../../domain/world/terrain';
import { type Bed, noiseField } from './range';
import { beyond } from './remains';

type Stone = (x: number, y: number, z: number) => [number, number, number];

// One tilted span of the same conduit as the gallery across the valley.
// Give each block a chipped arris. All six faces use the same displacement
// at their shared edges, including the underside seen through the opening.
export function causeway(bed: Bed, terrain: Terrain) {
  const x = -13.46,
    z = -154.6;
  if (!beyond(terrain, x, z, 5.46)) return;
  const next = mulberry32(118912);
  const split = noiseField(9182);
  const turn = 0.41,
    a = Math.cos(turn),
    b = Math.sin(turn);
  const slope = (u: number, v: number, w: number): [number, number, number] => {
    const lean = Math.max(0, v) * 0.294;
    return [x + u * a + w * b + lean * 0.37, v + 0.146 * u + 0.603, z - u * b + w * a + lean];
  };
  function block(surface: Stone, strength: number) {
    const leaf = 83 * next();
    const bevel = 0.102 + 0.083 * next();
    const inset = (k: number) => Math.sign(k) * Math.max(0, Math.abs(k) - 1 + bevel);
    // Reverse either parameter on a neighbouring face without opening cracks.
    const points = [-1, -0.932, -0.824, -0.58, -0.174, 0.174, 0.58, 0.824, 0.932, 1];
    function face(plane: (u: number, v: number) => [number, number, number]) {
      const last = new Int32Array(points.length);
      for (const [j, v] of points.entries()) {
        let left = 0,
          below = 0;
        for (const [i, u] of points.entries()) {
          const [p, q, r] = plane(u, v);
          const dx = inset(p),
            dy = inset(q),
            dz = inset(r);
          const eroded = split(leaf + p * 2.41 + r * 1.65, q * 2.86 - r * 0.77);
          const roll = 1 - bevel / Math.hypot(dx, dy, dz) + 0.184 * eroded;
          const [X, Y, Z] = surface(p - dx * roll, q - dy * roll, r - dz * roll);
          const shade = strength * (0.972 - 0.648 * roll + 0.087 * eroded);
          const k = bed.vertex(X, Y, Z, 0.491, shade * 1.65, 0.38);
          if (i && j) bed.join(below, last[i]!, left, k);
          below = last[i]!;
          last[i] = k;
          left = k;
        }
      }
    }
    for (const s of [-1, 1]) {
      face((u, v) => [s * u, v, s]);
      face((u, v) => [s, v, -s * u]);
      face((u, v) => [u, s, -s * v]);
    }
  }
  // The impost and the stones below it are anchored down in the chasm.
  for (const side of [-1, 1]) {
    const foot = 3.69 * side;
    for (const [h, half, width, depth] of [
      [-10.83, 8.88, 1.06, 1.16],
      [-1.723, 0.383, 0.99, 1.04],
      [-1.047, 0.343, 0.89, 0.96],
      [-0.56, 0.224, 0.77, 0.87],
      [-0.187, 0.19, 0.846, 0.937],
    ] as const) {
      block((u, v, w) => slope(foot + width * u, h + v * half, depth * w), 0.785);
    }
  }
  const count = 15;
  for (let i = 0; i < count; i++) {
    const arc = ((i + 0.5) * Math.PI) / count;
    const sill = 3.066 + next() * 0.065;
    const course = (i === 7 ? 1.514 : i === 4 || i === 11 ? 0.763 : 1.131) + next() * 0.261;
    const edge = (i === 7 ? 0.934 : 0.811) + next() * 0.141;
    const top = 0.846 + next() * 0.32;
    const chip = i === 5 ? 0.51 : i === 12 ? 0.34 : 0;
    block((u, v, w) => {
      const angle = arc + (v * 0.493 * Math.PI) / count;
      const r = sill + (u + 1) * 0.5 * course * (1 - chip * Math.max(0, w + v - 0.59));
      return slope(Math.cos(angle) * r, Math.sin(angle) * r, w * edge);
    }, top);
  }

  // Pieces from the spandrel, pitched against the surviving pier. A
  // high slab on the other bank ends in a short, broken retaining wall.
  for (const [px, pz, width, depth, top, lean, yaw] of [
    [-11.06, -153.62, 0.91, 0.78, 2.06, -0.76, 0.731],
    [-9.29, -154.27, 0.86, 0.74, 1.38, -0.51, 0.25],
    [-7.99, -153.07, 0.77, 0.79, 0.83, 0.27, -0.25],
    [-8.49, -156.93, 0.65, 0.97, 2.76, -0.79, -0.14],
    [-8.59, -158.74, 0.61, 0.69, 1.71, -0.51, 0.24],
    [9.64, -159.35, 0.92, 0.75, 1.23, 0.61, -0.94],
    [8.74, -157.62, 1.34, 0.63, 1.02, 0.24, 0.46],
    [7.43, -156.05, 0.68, 0.61, 0.62, 0.18, -0.37],
  ] as const) {
    if (!beyond(terrain, px, pz, Math.hypot(width, depth) * 1.05 + Math.abs(lean))) continue;
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    const shear = split(px, pz);
    block((u, v, w) => {
      const high = Math.max(0, v * 1.381 - 0.381);
      const chip = Math.max(0, 0.67 * w + shear * u + 0.62 * v - 0.964);
      const lift = (top + 0.43 * lean * u - 0.491 * chip) * high + Math.min(0, (v - 0.276) * 6.71);
      return [
        px + u * width * c + w * depth * s + lean * high,
        lift,
        pz - u * width * s + w * depth * c,
      ];
    }, 0.93);
  }
}
