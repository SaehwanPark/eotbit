import { mulberry32 } from '../../../domain/shared/prng';
import { Bed, centreZ, turn } from './range';

// Columns sheared off the escarpment. Individual vertical joints end at
// different heights. Successive layers share the same fracture.
export function outliers(bed: Bed) {
  const random = mulberry32(160211);
  const signed = () => random() * 2 - 1;
  const cut = (v: number) => Math.sign(v) * Math.abs(v) ** 0.633;
  function spine(x: number, north: number, top: number, r: number, drop: number, lean: number) {
    const theta = 0.32 + signed() * 0.47;
    const co = Math.cos(theta),
      si = Math.sin(theta);
    const kick = lean + signed() * 0.106;
    const slope = signed() * 0.52;
    const fault = random() * 0.65;
    const l = 14;
    const profile = [
      [-1, 1.55],
      [-0.54, 1.35],
      [-0.46, 1.085],
      [-0.22, 1.05],
      [-0.201, 0.91],
      [-0.18, 0.955],
      [-0.088, 0.91],
      [-0.031, 0.81],
      [0, 0.647],
      [0.005, 0.41],
      [0.014, 0.002],
    ] as const;
    const joints = Array.from({ length: l }, () => 0.906 + 0.173 * signed());
    const fold = signed() * 0.11;
    bed.grid(l, profile.length - 1, (i, j) => {
      const a = (turn * i) / l;
      const [dy, scale] = profile[j]!;
      const width = r * scale * (joints[i]! + 0.045 * signed());
      const u = cut(Math.cos(a)) * width;
      const v = cut(Math.sin(a)) * width * 1.136;
      const fall = drop * dy;
      const uplift =
        u * slope + v * fold + (0.173 * r * signed() - fault * r * Math.abs(Math.sin(a))) * scale;
      const darkness = 0.75 + 0.276 * signed() - 0.24 * Number(j === 4);
      return bed.vertex(
        x + kick * fall + u * co - v * si,
        top + fall + uplift,
        centreZ - north - v * co - u * si,
        j >= 8 ? 0.63 : 0.033,
        darkness,
      );
    });
  }
  function ridge(
    x: number,
    t: number,
    y: number,
    extent: number,
    width: number,
    height: number,
    n: number,
    slope: number,
  ) {
    for (let i = 0; i < n; i++) {
      const f = (2 * i) / (n - 1) - 1;
      const s = 1 - Math.abs(f) ** 1.37;
      const size = width * (0.26 + 0.81 * random());
      const h = y + height * s * (0.639 + 0.434 * random()) + signed() * 0.287 * width;
      spine(x + width * signed() * 0.85, t + f * extent, h, size, Math.max(18, h + 46), slope);
      spine(
        x - Math.sign(x) * size * 0.833,
        t + f * extent + signed() * size,
        h - size * (0.84 + 2 * random()),
        size * 0.536,
        Math.max(18, h + 45),
        slope * 0.72,
      );
    }
  }
  ridge(-149, 237, 19, 52, 3.83, 6.81, 28, 0.008);
  ridge(-129, 382, 16, 46, 3.66, 7.32, 29, -0.057);
  ridge(-120, 343, 9.1, 37, 3.62, 6.9, 22, -0.073);
  ridge(-91, 223, 6, 29, 3.2, 5.92, 21, 0.052);
  ridge(-84, 261, 2, 28, 3.43, 6.94, 21, 0.052);
  ridge(-72, 122, -3, 26, 3.2, 2.35, 15, 0.08);
  ridge(-42, 47, -6, 18, 2.66, 3.4, 11, 0.066);
  ridge(-65, -27, 2, 32, 3.92, 7.3, 17, -0.077);
  ridge(143, 263, 6, 27, 3.5, 8.0, 19, 0.13);
  ridge(149, 242, 12, 8, 2.62, 2.78, 6, 0.211);
  ridge(146, 231, 7, 16, 4.1, 5.68, 11, 0.116);
  ridge(108, 161, 0.1, 31, 5.5, 6.65, 14, -0.162);
  ridge(82, 181, -1, 19, 3.6, 5.32, 12, -0.064);
  ridge(71, 210, -3, 33, 4.54, 5.87, 15, 0.06);
  ridge(67, 132, -7.8, 27, 2.3, 4.3, 17, 0.098);
  ridge(45, 57, -9.2, 17, 1.9, 4.78, 17, 0.05);
  ridge(41, -42, -5, 25, 2.55, 4.76, 11, 0.17);
  ridge(-133, 29, 33, 34, 5.3, 14.3, 24, -0.095);
  ridge(-132, 157, 21, 39, 4.7, 16.5, 29, -0.141);
  ridge(-131, 242, 19, 45, 5.2, 18.4, 32, -0.084);
  ridge(-62, 51, 1, 29, 4.2, 11.6, 16, 0.082);
  ridge(-46, -91, -4, 19, 3.2, 6.7, 19, 0.064);
  ridge(78, -59, 3, 27, 4.7, 9.7, 18, 0.131);
  ridge(123, -22, 15, 37, 5.8, 18.9, 24, 0.071);
  ridge(133, 74, 13, 42, 6.2, 13.6, 27, 0.12);
}
