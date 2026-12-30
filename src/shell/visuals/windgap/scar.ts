import type { Terrain } from '../../../domain/world/terrain';
import { abutments } from './abutments';
import { causeway } from './causeway';
import { cornice, type Shelf } from './crown';
import { beyond } from './remains';
import { outliers } from './spurs';
import { Bed, centreZ, noiseField, ramp } from './range';

// Northing from the keeper, distance to the road axis, elevation of the
// gritstone lip, all in metres. The shelf breaks twice on either bank.
type Survey = readonly [number, number, number][];
const right: Survey = [
  [-278, 75, -3],
  [-163, 78, 7],
  [-116, 110, 16],
  [-91, 105, 12.7],
  [-72, 92, 16.1],
  [-65, 85, 16.3],
  [-57, 74, 9.6],
  [-32, 65, 7.8],
  [-17, 72, 4.1],
  [2, 60, 9.1],
  [36, 74, 12],
  [73, 91, 15.3],
  [100, 102, 1.3],
  [131, 96, 4],
  [151, 91, 4.3],
  [177, 89, 2.3],
  [203, 83, 3.2],
  [217, 70, 3.04],
  [232, 66, 3.1],
  [258, 65, -1.4],
  [281, 51, -3.74],
  [338, 69, -6],
];
const left: Survey = [
  [-302, 69, -2],
  [-201, 99, 7.8],
  [-160, 91, 7.2],
  [-110, 81, 8],
  [-82, 70, 12.4],
  [-61, 74, 13.6],
  [-38, 63, 7.7],
  [-19, 64, 10.1],
  [6, 69, 6.1],
  [46, 79, 12],
  [67, 63, 15.7],
  [74, 75, 16.1],
  [105, 97, 6.4],
  [125, 101, 5],
  [154, 103, 7],
  [180, 97, 7.3],
  [197, 91, 6],
  [221, 96, 10.8],
  [232, 88, 12.94],
  [245, 79, 8],
  [275, 76, 7],
  [293, 68, -2],
  [350, 49, -8],
];
const terraceRight: Survey = [
  [-189, 59, -7],
  [-127, 91, -4],
  [-91, 73, -2.6],
  [-71, 60, 1.9],
  [-52, 42, -1.1],
  [-32, 29, -2.8],
  [-17, 30, 1.61],
  [0, 39, 7.6],
  [11, 36, 10.4],
  [26, 32, 5.82],
  [38, 31, 4.85],
  [49, 37, 1.8],
  [64, 58, -4.1],
  [97, 74, -1.5],
  [127, 68, -2.25],
  [149, 63, -1.83],
  [177, 54, -3.31],
  [192, 47, -5.4],
  [217, 53, -3.3],
  [263, 63, -13],
];
const terraceLeft: Survey = [
  [-212, 46, -9],
  [-146, 47, -1],
  [-106, 44, 2.4],
  [-88, 47, -2.3],
  [-64, 41, -4.3],
  [-40, 32, 1.6],
  [2, 38, 1.3],
  [23, 30, 7.3],
  [35, 32, 6.71],
  [49, 39, 4.06],
  [64, 45, 3.89],
  [92, 50, 2.3],
  [105, 70, -0.81],
  [134, 66, -2.75],
  [166, 76, -4.4],
  [193, 65, -5.31],
  [211, 42, -6.1],
  [240, 41, -3.2],
  [259, 52, -7],
];
const distantEast: Survey = [
  [-303, 154, 14],
  [-185, 166, 22],
  [-123, 123, 17],
  [-96, 149, 29],
  [-35, 132, 34],
  [-21, 137, 35],
  [6, 164, 23],
  [48, 145, 25],
  [87, 153, 31],
  [123, 158, 20],
  [169, 155, 19],
  [208, 158, 12],
  [238, 151, 14.1],
  [258, 147, 13.5],
  [267, 144, 5],
  [289, 146, 4.97],
  [316, 123, 1],
  [356, 121, -5.4],
  [418, 118, -8],
];
const distantWest: Survey = [
  [-320, 139, -3],
  [-270, 162, 11],
  [-171, 135, 15],
  [-114, 116, 27],
  [-30, 152, 27],
  [-5, 145, 31],
  [24, 130, 44],
  [43, 137, 46],
  [60, 145, 35],
  [89, 138, 28],
  [133, 141, 24],
  [161, 135, 39],
  [186, 144, 40],
  [208, 152, 29],
  [224, 151, 23],
  [247, 148, 37.34],
  [259, 145, 36],
  [305, 141, 28],
  [341, 135, 17.6],
  [375, 130, 21.07],
  [391, 125, 23.9],
  [404, 116, 12.4],
  [423, 93, 2],
];

function sample(line: Survey, t: number) {
  const at = line.findIndex(([z]) => z > t);
  if (at === 0) return line[0]!;
  if (at < 0) return line[line.length - 1]!;
  const a = line[at - 1]!,
    b = line[at]!;
  const mix = (t - a[0]) / (b[0] - a[0]);
  const weight = mix * 0.71 + 0.29 * ramp(0, 1, mix);
  return [t, a[1] + weight * (b[1] - a[1]), a[2] + weight * (b[2] - a[2])] as const;
}

// A thick dipping bed breaks off on the west. The lower, more distant
// east bank exposes the reverse face of the same fault. The inward ends
// are left ragged so the two lips never form a second gate over the road.
function headlands(bed: Bed, terrain: Terrain) {
  const rim = [
    [8.8, 0.63],
    [8.3, -1.76],
    [6.42, -3.52],
    [3.8, -3.79],
    [2.26, -3.23],
    [1.63, -4.14],
    [-3.6, -4.68],
    [-7.29, -3.9],
    [-8.43, -2.7],
    [-9.18, 0.49],
    [-8.47, 2.56],
    [-6.6, 3.36],
    [-3.53, 3.67],
    [-2.81, 3.09],
    [-2.27, 4.07],
    [1.13, 4.45],
    [2.45, 3.65],
    [4.92, 3.41],
    [5.38, 2.52],
    [7.46, 2.09],
  ] as const;
  // Depth below the turf, fraction of the rim, exposure to skylight.
  const beds = [
    [32, 1, 0.42],
    [6, 0.99, 0.74],
    [3.04, 0.948, 0.84],
    [2.46, 0.935, 1],
    [2.36, 0.844, 0.45],
    [2.13, 0.84, 0.52],
    [1.92, 0.892, 0.76],
    [0.48, 0.877, 0.96],
    [0.18, 0.851, 1],
    [0.05, 0.784, 1],
    [0, 0.46, 1],
    [0, 0, 1],
  ] as const;
  const radius = Math.max(...rim.map(([u, v]) => Math.hypot(u, v)));
  const split = noiseField(7423);
  for (const [x, z, side, crest, dip, thickness] of [
    [-25.6, -226.3, 1, 4.94, 0.232, 1.23],
    [28, -236.2, -1, 1.86, 0.144, 0.71],
  ] as const) {
    if (!beyond(terrain, x, z, radius)) continue;
    bed.grid(rim.length, beds.length - 1, (i, j) => {
      const [u, v] = rim[i]!;
      const [depth, span, light] = beds[j]!;
      // A vertical cleft follows the same corner through both courses.
      // Erosion only cuts into the surveyed disc, including at the toe.
      const cleft = split(x + u * 0.53, v * 0.68);
      const reach = span * (0.957 + 0.043 * cleft);
      const dx = u * reach,
        dz = side * v * reach;
      const tilt = dip * dx + 0.18 * dz;
      const fracture = reach * (0.39 * cleft + 0.22 * split(u + x, v - 0.18 * depth));
      const y = crest - tilt - depth * thickness + fracture;
      return bed.vertex(x + side * dx, y, z + dz, depth < 0.2 ? 0.83 : 0.04, light);
    });
  }
}

export function shelves(terrain: Terrain) {
  const bed = new Bed();
  const noise = noiseField(81221);
  const mantle: Shelf[] = [];
  function cliff(line: Survey, sign: number, scale: number, spacing: number) {
    const begin = line[0]![0],
      end = line.at(-1)![0];
    const count = Math.ceil((end - begin) / spacing);
    const profiles = [
      [-61, -10],
      [-36, -8],
      [-26, -5],
      [-23, -3.7],
      [-20, -3.1],
      [-17, -2.65],
      [-14, -2.6],
      [-12, -2.48],
      [-11, -2.01],
      [-10.5, -1.23],
      [-8.9, -1.18],
      [-7.1, -1.04],
      [-5.61, -0.76],
      [-4.03, -0.72],
      [-2.88, -0.53],
      [-1.61, -0.4],
      [-0.86, -0.34],
      [-0.26, -0.13],
      [0, 0.29],
      [0.06, 1.2],
      [0.09, 2.46],
      [0.26, 4.88],
      [0.57, 8],
      [0.73, 11],
      [0.87, 15],
      [1.06, 21],
      [1.08, 29],
      [0.22, 39],
      [-4, 47],
      [-19, 56],
      [-62, 60],
    ] as const;
    const last = new Int32Array(profiles.length);
    for (let i = 0; i <= count; i++) {
      const t = begin + ((end - begin) * i) / count;
      const [, span, crest] = sample(line, t);
      const s = t + 137 * sign + span * 0.207;
      const uplift =
        (noise(s * 0.049, span * 0.061) * 0.976 + noise(s * 0.16, span * 0.15) * 0.411) * scale;
      const saw = noise(s * 0.459, 4.658) * 0.226 + noise(s * 1.27, 9.43) * 0.116;
      const divide = ramp(0.42, 0.87, noise(0.146 * s, 2.31));
      let lower = 0;
      for (let j = 0; j < profiles.length; j++) {
        const [h, out] = profiles[j]!;
        const face = h < 0 ? 1 : ramp(10, 0, out);
        const a = s - 0.13 * h + noise(h * 0.23, s * 0.222) * 0.52;
        const w = h + noise(a * 0.18, h * 0.1) * 0.51 + uplift;
        const seam = (1 - ramp(0.039, 0.196, Math.abs(noise(a * 0.299, w * 0.03)))) * 0.85;
        const crack =
          noise(a * 0.427, w * 0.076) + noise(a * 1.02, w * 0.328) * 0.398 - 0.876 * seam;
        const rib = noise(0.13 * a, w * 0.031) * 1.46 + noise(0.068 * a, w * 0.041) * 1.81;
        const veil = noise(0.561 * a, w * 1.07) * 0.269 + noise(1.31 * a, w * 1.11) * 0.139;
        const widening = out * scale + face * (0.765 * crack + rib + veil + divide * 1.84);
        const sloping =
          noise((s + out) * 0.046, out * 0.06) * 1.31 + noise(s * 0.33, out * 0.36) * 0.197;
        const depth =
          crest +
          uplift +
          0.89 * saw +
          Math.min(h, 0) * scale +
          Math.max(0, h) +
          (face * 0.17 * crack + (1 - face) * sloping) -
          divide * (1.23 * face + 0.553);
        const north = t + 0.135 * crack + noise(t * 0.074, 0.46 * out) * 0.236;
        const cover = ramp(
          -0.62,
          0.33,
          noise(0.077 * s, 0.186 * out) + 0.321 * noise(s * 0.491, out),
        );
        const roots = h > -0.18 ? 0.15 + 0.84 * cover : h > -0.7 ? 0.25 : 0.041;
        if (
          scale <= 1.1 &&
          j >= 18 &&
          j <= 23 &&
          Math.abs(t) < 232 &&
          cover < 0.67 &&
          noise(2.74 * s, 1.72 * j) > 0.357
        ) {
          mantle.push([sign * (span + widening), depth, centreZ - north]);
        }
        const shade =
          (0.96 - 0.33 * seam * face + 0.081 * crack - 0.28 * divide) *
          (0.58 + 0.42 * ramp(-21, -6, h));
        const index = bed.vertex(sign * (span + widening), depth, centreZ - north, roots, shade);
        if (i && j) {
          if (sign < 0) bed.join(lower, index - 1, last[j]!, index);
          else bed.join(index - 1, lower, index, last[j]!);
        }
        lower = last[j]!;
        last[j] = index;
      }
    }
  }
  cliff(distantEast, 1, 1.56, 1.16);
  cliff(distantWest, -1, 1.78, 1.2);
  cliff(left, -1, 1, 0.68);
  cliff(right, 1, 1.1, 0.67);
  cliff(terraceLeft, -1, 0.71, 0.35);
  cliff(terraceRight, 1, 0.8, 0.37);
  outliers(bed);
  abutments(bed, terrain);
  cornice(bed, mantle);
  causeway(bed, terrain);
  headlands(bed, terrain);
  return bed.geometry();
}
