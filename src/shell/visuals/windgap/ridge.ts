import type { Terrain } from '../../../domain/world/terrain';
import { Bed, noiseField, ramp } from './range';

// The near and far crests cross in silhouette. The broad opening on
// the right follows both branches past the eastern watch.
const distances = [
  [-143, 40, 43, -24, -24, -24, -24],
  [-131, 34, 49, 4.6, 3.1, 16.9, 11.7],
  [-119, 28, 58, 6.7, 5.3, 13.2, 9.6],
  [-108, 33, 71, 1.8, 5.6, 11.3, 17.4],
  [-97, 37, 75, 3.4, 8.2, 16.3, 20.4],
  [-83, 33, 72, 7.6, 10.7, 19.3, 17.6],
  [-71, 35, 69, 6.3, 5.2, 15.2, 9.7],
  [-59, 42, 56, 4.2, 2.1, 18.7, 10.6],
  [-50, 36, 43, 5.7, 4.8, 15.6, 17.1],
  [-36, 30, 39, 3.1, 5.9, 11.3, 13.2],
  [-23, 32, 37, 1.2, 3.3, 13.7, 18.4],
  [-13, 37, 41, -22, -22, -22, -22],
] as const;
const profile = [
  [0, 0],
  [0.018, 0.47],
  [0.076, 0.73],
  [0.091, 0.84],
  [0.21, 0.87],
  [0.19, 0.91],
  [0.24, 0.982],
  [0.32, 1],
  [0.64, 0.972],
  [0.82, 0.89],
  [0.97, 0.65],
  [1, 0],
] as const;

export function ridge(terrain: Terrain, east: boolean, far: boolean) {
  const bed = new Bed(),
    sign = east ? 1 : -1;
  const noise = noiseField((far ? 3107 : 816) + (east ? 109 : 0));
  const width = far ? 19 : 10.8;
  let prev: number[] = [];
  let span = 1;
  const count = 390;
  for (let i = 0; i <= count; i++) {
    const z = -143 + i / 3;
    if (z > distances[span]![0]) span++;
    const a = distances[span - 1]!,
      b = distances[span]!;
    const u = ramp(a[0], b[0], z);
    const blend = (k: number) => a[k]! * (1 - u) + b[k]! * u;
    const swell = 2.13 * noise(z * 0.069, 0.37);
    const rib = noise(z * 0.38, 1.4);
    const split = ramp(0.31, 0.035, Math.abs(noise(z * 0.26, 0.2)));
    const ledge = blend((east ? 4 : 3) + (far ? 2 : 0)) + swell + 0.42 * rib - 1.18 * split;
    const bank = blend(east ? 2 : 1) + (far ? 19 : 0) + swell;
    const row: number[] = [];
    for (const [depth, rise] of profile) {
      const flint = noise(z * 1.17, rise * 4.1);
      const front = 1 - ramp(0.22, 0.62, depth);
      const cut = (1.13 * split + 0.48 * flint - 0.93 * rib) * front;
      const x = sign * (bank + width * depth + cut);
      const y = -44 + (ledge + 44) * rise + 0.24 * flint * rise;
      // Omit an entire spur on a layout without enough margin. The
      // root is buried, but even its widest section must clear the road.
      if (terrain.edgeDistance(x, z) < 3) return;
      const moss = ramp(0.95, 1, rise) * (0.56 + 0.37 * noise(z * 0.24, 5 * depth));
      const shade = (far ? 0.86 : 0.69) + 0.063 * flint - 0.17 * split * front;
      row.push(bed.vertex(x, y, z, moss, shade, far ? 0.11 : 0.46));
    }
    for (let j = 0; j < row.length; j++) {
      const k = (j + 1) % row.length;
      if (i) {
        if (east) bed.join(prev[k]!, prev[j]!, row[k]!, row[j]!);
        else bed.join(prev[j]!, prev[k]!, row[j]!, row[k]!);
      }
    }
    // Close the end sections beneath the soil at either end.
    if (!i || i === count) {
      const centre = bed.vertex(sign * (bank + 0.48 * width), -38, z, 0, 0.36);
      if ((i === 0) !== east) row.reverse();
      for (let j = 0; j < row.length; j += 2)
        bed.join(row[j]!, row[j + 1]!, centre, row[(j + 2) % row.length]!);
      if ((i === 0) !== east) row.reverse();
    }
    prev = row;
  }
  return bed.geometry();
}
