import { createNoise2D } from 'simplex-noise';
import { BufferGeometry, Float32BufferAttribute } from 'three';
import { mulberry32 } from '../../../domain/shared/prng';

export const centreZ = -192;
export const turn = 2 * Math.PI;
export const noiseField = (seed: number) => createNoise2D(mulberry32(seed));
export function ramp(a: number, b: number, x: number) {
  const k = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
}

// The last 120 metres of the conventional depth range also contain the
// inaccessible skyline. The foreground retains its unmodified depth.
export const rockProjection = `
  vec4 clip=projectionMatrix*modelViewMatrix*vec4(position,1.);
  clip.z=min(clip.z,clip.w*.999988-.099);
  gl_Position=clip;
`;

export class Bed {
  private readonly points: number[] = [];
  private readonly climate: number[] = [];
  private readonly triangles: number[] = [];
  vertex(x: number, y: number, z: number, turf: number, shade: number, stone = 0) {
    this.climate.push(turf, shade, stone);
    return this.points.push(x, y, z) / 3 - 1;
  }
  panel(corners: readonly (readonly [number, number, number])[], shade: number) {
    const ids = corners.map(([x, y, z]) => this.vertex(x, y, z, 0, shade, 1));
    this.join(ids[0]!, ids[1]!, ids[3]!, ids[2]!);
  }
  // Advance clockwise around the valley, then up the slope.
  join(a: number, b: number, c: number, d: number) {
    this.triangles.push(a, b, c, b, d, c);
  }
  grid(width: number, n: number, point: (i: number, j: number) => number) {
    const first = this.points.length / 3;
    for (let j = 0; j <= n; j++)
      for (let i = 0; i < width; i++) {
        const k = point(i, j);
        if (j === 0) continue;
        const prev = i ? k - 1 : first + (j + 1) * width - 1;
        this.join(prev - width, k - width, prev, k);
      }
  }
  geometry() {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.points, 3));
    g.setAttribute('climate', new Float32BufferAttribute(this.climate, 3));
    g.setIndex(this.triangles);
    g.computeVertexNormals();
    return g;
  }
}

// The nearer shoulder is offset from the next one so their saddles cannot
// coincide. A glacial trough continues the axis of the road to the north.
export function ranges() {
  const bed = new Bed();
  const noise = noiseField(1333);
  const ridged = (x: number, y: number) => 1 - Math.abs(noise(x, y));
  const width = 1680;
  function shoulder(r: number, crest: number, level: number, drift: number) {
    const steps = 24;
    bed.grid(width, steps, (i, j) => {
      const az = (turn * i) / width;
      const x = Math.sin(az),
        z = -Math.cos(az);
      const f = j / steps;
      const distance = r * (0.73 + 0.51 * f + 0.053 * noise(x * 4, z * 4));
      const u = (distance * x) / r,
        v = (distance * z) / r;
      const a = drift + u * 4.74 + 0.093 * noise(6 * u, 6 * v),
        b = 4.74 * v + drift + 0.049 * noise(8 * v, 8 * u);
      const trough = ramp(0.02, 0.65, Math.abs(x + 0.096 * Math.sin(drift))) * ramp(-0.3, -0.92, z);
      const gap = Math.exp(-(0.5 * ((x - 0.143) / 0.217) ** 2)) * ramp(-0.79, -1, z);
      const light = ramp(0.05, 0.3, x) * ramp(-0.73, -0.97, z);
      // Cut the near saddle deeper than the two distant ridges. The
      // staggered crests descend behind the keeper instead of lining up
      // with the tops of both upper stones on the approach.
      const saddle = ramp(-0.86, -0.994, z) * (1 - ramp(0.072, 0.358, Math.abs(x + 0.025)));
      const sides =
        level -
        saddle * (r === 702 ? 41 : r === 1160 ? 52 : 18) +
        gap * (r === 702 ? 11 : r === 1160 ? 13 : 4) +
        crest * (0.577 * trough + 0.43 * ramp(-0.87, -0.29, z) - 0.21 * light);
      let detail = 0;
      for (let frequency = 1; frequency <= 32; frequency *= 2) {
        const h = ridged(a * frequency, b * frequency);
        detail += (h * h - 0.433) / frequency ** 1.079;
      }
      // A continuous crest with broad drainage fans falling away from it.
      // The small vertical faults lose relief along with the slope.
      const shoulderLine = noise(2.74 * x + drift, 2.74 * z);
      const erosion = noise(8.13 * x + 2 * drift, 7.21 * z) * 0.132;
      const foot = ramp(0.04, 0.63 + 0.053 * shoulderLine, f);
      const y =
        sides * (0.938 + 0.103 * detail + 0.297 * shoulderLine + erosion) +
        (1.36 + crest * 0.013) * detail -
        r * (0.16 * (1 - foot) + 0.065 * ramp(0.614, 1, f));
      return bed.vertex(x * distance, y, z * distance + centreZ, 0.14, 0.81 + 0.14 * detail);
    });
  }
  shoulder(1160, 190, 33, 2.73);
  shoulder(702, 155, 12, 15.82);
  shoulder(412, 91, -2, 7.15);
  // Close the valley below the mist so a downward sightline between
  // spurs can never reveal the part of the sky below the horizon.
  bed.grid(256, 45, (i, j) => {
    const a = (i * turn) / 256,
      d = 0.01 + j * 8;
    const x = Math.sin(a) * d,
      z = -Math.cos(a) * d;
    return bed.vertex(x, -29 + noise(x * 0.052, z * 0.05) * 3.5, z + centreZ, 0, 0.131);
  });
  return bed.geometry();
}
