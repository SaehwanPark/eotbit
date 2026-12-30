import type { Terrain } from '../../../domain/world/terrain';
import { Bed, noiseField, ramp, turn } from './range';
import { beyond } from './remains';

// The lower ledges step into the valley. Wind strips a narrow course
// under each overhang, then leaves a bank of turf on the sloping cap.
const profile = [
  [-7, 0.96],
  [-2, 0.97],
  [-1.3, 0.94],
  [-1, 0.83],
  [-0.88, 0.81],
  [-0.84, 0.75],
  [-0.8, 0.82],
  [-0.69, 0.83],
  [-0.59, 0.77],
  [-0.53, 0.72],
  [-0.5, 0.62],
  [-0.44, 0.69],
  [-0.32, 0.71],
  [-0.26, 0.64],
  [-0.23, 0.57],
  [-0.18, 0.62],
  [-0.13, 0.61],
  [-0.07, 0.56],
  [-0.054, 0.53],
  [-0.04, 0.48],
  [-0.018, 0.36],
  [-0.01, 0.18],
] as const;

export function cutbank(terrain: Terrain) {
  const rock = new Bed();
  const erosion = noiseField(912317);
  const steps = 64;
  for (const [x, z, r, cap] of [
    [-19, -19, 5.7, 1.6],
    [-14, -32, 3.6, -0.3],
    [-25, -45, 4.7, 0.7],
    [-28, -62, 6.2, 4.3],
    [-21, -70, 5.8, 2.1],
    [-14, -85, 4.9, 1.7],
    [-23, -96, 7.8, 5.4],
    [-28, -119, 5.1, 1.6],
    [-31, -132, 7.4, 3.6],
    [21, -23, 6.2, 0.36],
    [25, -39, 5.5, 1.6],
    [30, -52, 5, 0.7],
    [16, -88, 4.7, 1.1],
    [18, -93, 4.8, 1.6],
    [29, -130, 5.6, 1.7],
  ] as const) {
    if (!beyond(terrain, x, z, r)) continue;
    const foot = rock.vertex(x, -44, z, 0, 0.2);
    const crown = rock.vertex(x, cap, z, 0.82, 0.91);
    let previous: number[] = [];
    for (const [h, w] of profile) {
      const row = [];
      for (let i = 0; i < steps; i++) {
        const a = (turn * i) / steps,
          u = Math.cos(a),
          v = -Math.sin(a);
        const joint = erosion(x + 0.41 * h + 4 * u, z + 3 * v);
        const nick = 1 - ramp(0.02, 0.21, Math.abs(joint));
        const chip = erosion(11 * u + z + 4 * h, 13 * v + x);
        const d = r * w * (0.86 + 0.09 * joint + 0.04 * chip - 0.14 * nick);
        const dx = 0.57 * d * u,
          dz = 0.94 * d * v;
        const slope = 0.26 * dx - 0.17 * dz + 0.07 * r * w * (joint + 0.28 * chip);
        const y = h === -7 ? -44 : cap + r * h + slope;
        row.push(
          rock.vertex(
            x + 0.94 * dx + 0.33 * dz,
            y,
            z + 0.94 * dz - 0.33 * dx,
            ramp(-0.14, -0.01, h) * (0.71 + 0.22 * joint),
            (0.84 + 0.12 * chip - 0.27 * nick) * (0.39 + 0.61 * ramp(-2, -0.3, h)),
            0.21,
          ),
        );
      }
      for (let i = 0; i < steps; i++) {
        const j = (i + 1) % steps;
        if (previous.length) rock.join(previous[i]!, previous[j]!, row[i]!, row[j]!);
        else if (i % 2 === 0) rock.join(row[(i + 2) % steps]!, row[j]!, foot, row[i]!);
      }
      previous = row;
    }
    for (let i = 0; i < steps; i += 2)
      rock.join(previous[i]!, previous[i + 1]!, crown, previous[(i + 2) % steps]!);
  }
  return rock.geometry();
}
