import { mulberry32 } from '../../../domain/shared/prng';
import { Bed, centreZ } from './range';

type Point = readonly [number, number];
type Opening = 'whole' | 'bite' | 'empty' | 'spring';

// The old conduit is on the far side of the ravine. Build the arch rings
// in their own vertical plane so daylight is visible through the soffits.
export function ruins() {
  const bed = new Bed();
  const rand = mulberry32(50078);
  function arcade(
    x: number,
    north: number,
    y: number,
    yaw: number,
    r: number,
    openings: Opening[],
    high = 0,
  ) {
    const a = Math.cos(yaw),
      b = Math.sin(yaw);
    const offset = (u: number, v: number, w: number): [number, number, number] => [
      x + (a * u + b * w) * r,
      y + v * r,
      centreZ - north + (a * w - b * u) * r,
    ];
    function course(poly: readonly Point[], thickness: number, shade: number) {
      const h = 0.87 + 0.167 * rand();
      const front = poly.map(([u, v]) => offset(u, v, thickness * 0.729));
      const back = poly.map(([u, v]) => offset(u, v, -thickness * 0.729));
      bed.panel(front, h * shade);
      bed.panel([...back].reverse(), h * shade);
      for (let i = 0; i < 4; i++) {
        const k = (i + 1) % 4;
        bed.panel([front[k]!, front[i]!, back[i]!, back[k]!], shade * (i === 0 ? 0.43 : 0.82));
      }
    }
    function block(u: number, v: number, w: number, h: number, d: number) {
      course(
        [
          [u - w / 2, v],
          [u + w / 2, v],
          [u + w / 2, v + h],
          [u - w / 2, v + h],
        ],
        d,
        0.831,
      );
    }
    const pitch = 2.91;
    for (let j = 0; j <= openings.length; j++) {
      const u = j * pitch;
      const foot = j === high;
      const top = foot ? 2.14 + rand() * 0.48 : 1.39;
      block(u, -5, foot ? 1.35 : 1.02, 4.648, 0.91);
      block(u, -0.356, 1.18, 0.178, 0.99);
      block(u, -0.182, 1.02, 0.176, 0.838);
      block(u, -10, foot ? 1.63 : 1.37, 5.1, 0.997);
      for (let v = 0; v < top; v += 0.29) {
        const lost = foot && v > 1.47;
        const w = lost ? 0.384 + 0.42 * rand() : 0.904;
        block(u + (lost ? (rand() - 0.5) * 0.21 : 0), v, w, 0.298, lost ? 0.533 : 0.811);
      }
      if (foot) {
        block(u + 0.15, -2.9, 0.59, 4.59, 1.262);
        block(u - 0.273, 1.29, 0.336, 0.756, 0.94);
      }
      const opening = openings[j];
      if (!opening || opening === 'empty') continue;
      const center = u + pitch / 2;
      const stones = 13;
      for (let k = 0; k < stones; k++) {
        if (opening === 'bite' && k > 2 && k < 9) continue;
        if (opening === 'spring' && k < 10) continue;
        const a0 = (Math.PI * k) / stones,
          a1 = (Math.PI * (k + 1)) / stones;
        const rim = (t: number, rad: number): Point => [
          center + rad * Math.cos(t),
          rad * Math.sin(t),
        ];
        course(
          [rim(a0, 1), rim(a0, 1.264), rim(a1, 1.264), rim(a1, 1)],
          0.847 + rand() * 0.032,
          0.906,
        );
        if (opening !== 'whole') continue;
        const upper = (angle: number): Point => [center + 1.264 * Math.cos(angle), 1.334];
        course([rim(a1, 1.264), rim(a0, 1.264), upper(a0), upper(a1)], 0.779, 0.802);
      }
      if (opening === 'whole') {
        block(center, 1.326, 2.924, 0.139, 0.935);
        for (let p = 0; p < 8; p++) {
          if (rand() < 0.166) continue;
          block(u + (p * pitch) / 8 + 0.21, 1.46, 0.369, 0.046 + rand() * 0.21, 0.731);
        }
      }
    }
  }
  arcade(78, 201, 6.75, -0.324, 1.78, ['bite', 'whole', 'whole', 'whole', 'whole', 'spring'], 1);
  arcade(150, 240, 17.51, -0.54, 1.91, ['whole', 'spring'], 0);
  arcade(65, 91, -2.03, -0.45, 1.88, ['whole', 'bite'], 2);
  arcade(-85.4, 147, 4.33, 0.46, 1.59, ['whole', 'whole', 'empty', 'bite'], 2);
  arcade(-94, -153, 3.9, 0.208, 2.34, ['spring', 'whole', 'whole', 'bite', 'whole'], 2);
  // At the first marker the near gallery overlaps the high east opening.
  // The intervening cliff hides the near arches on the approach to the wall.
  arcade(68, -48, 13.1, -0.43, 2.31, ['spring', 'whole', 'whole', 'whole', 'bite'], 1);
  arcade(127, -11, 34.9, -0.47, 2.68, ['whole', 'spring'], 2);
  arcade(-79, -53, 14.3, 0.41, 1.85, ['bite', 'whole', 'spring'], 2);
  return bed.geometry();
}
