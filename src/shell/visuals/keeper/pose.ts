import { Matrix4, Quaternion, Vector3 } from 'three';
import { ease, type StoneCue } from './score';

// Author the swing in Blender axes, around each real tenon. The delivery
// conversion is applied once, at the boundary with Three.
const move = (x: number, y: number, z: number) => new Matrix4().makeTranslation(x, y, z);
const lean = (a: number) => new Matrix4().makeRotationX(a);
const roll = (a: number) => new Matrix4().makeRotationY(a);
const twist = (a: number) => new Matrix4().makeRotationZ(a);
const turn = (pivot: Vector3, rotation: Matrix4) =>
  move(pivot.x, pivot.y, pivot.z)
    .multiply(rotation)
    .multiply(move(-pivot.x, -pivot.y, -pivot.z));
const change = new Matrix4().set(-1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1);

export type Bearings = ReadonlyMap<string, Vector3>;
type Transforms = Map<string, Matrix4>;

export function inThree(offset: Matrix4) {
  return change.clone().multiply(offset).multiply(change);
}

function body(c: StoneCue) {
  const hover = c.tick / 60;
  const air = (1 - c.drop) * (1 - c.brace);
  const loose = air * (1 - c.shock) * (1 - c.fan) * (1 - c.cross) * Number(!c.beam);
  const z = c.beam
    ? 0
    : -0.166 * (1 - c.started) * (1 - c.drop) +
      Math.sin(hover * 1.52) * 0.029 * loose * c.started -
      c.drop * (0.256 + 0.514 * c.drop) -
      0.164 * c.shock;
  const pitch =
    c.pitch +
    c.drop * -0.425 +
    (c.beam ? 0 : -(0.123 + 0.276 * c.drive) * c.brace * (1 - c.drop) + 0.071 * c.impact * air);
  const angle =
    0.854 * c.drop + (0.014 * Math.sin(hover * 1.13) * c.started - 0.082 * c.shear) * loose;
  return move(0, 0, z).multiply(lean(pitch)).multiply(roll(angle));
}

function plate(c: StoneCue, pivot: Vector3, s: number, h: number) {
  const fan = h < 0 ? c.fan : 0;
  // Clearance is taken up before rotation. During the last 30 beam ticks
  // only the four outer stones lean, leaving the aperture on the shot line.
  const bow = c.brace * (1 - c.drop);
  const load = c.force * (1 - bow);
  const pull = bow * 0.073 + load * 0.033 + fan * 0.142 + c.shock * 0.028;
  const lift = bow * 0.056 + load * 0.022 + c.kick * 0.013;
  const open = bow * 0.019 + load * 0.019 + fan * 0.148 + (h > 0 ? c.fan * 0.012 : 0);
  const backward = c.kick * 0.047 + c.strike * 0.021 - c.impact * 0.055 * (1 - c.drop);
  const local = move(s * pull, backward, h * lift).multiply(turn(pivot, roll(s * h * open)));
  return c.beam ? lean(-0.16 * bow).multiply(local) : local;
}

function spill(matrix: Matrix4, pivot: Vector3, name: string, side: number, drop: number) {
  const wedge = name.startsWith('Cheek');
  const west = side < 0;
  // Rest on the wide back faces, away from the lower point and the
  // immediate approach to the exposed aperture.
  const x = wedge ? side * 1.81 : west ? -2.17 : 0.614;
  const y = wedge ? (west ? -1.013 : -0.47) : west ? 0.346 : -0.747;
  const z = wedge ? -2.098 : -2.027;
  const yaw = wedge ? side * 0.46 : west ? 0.856 : -0.977;
  const centre = pivot.clone().applyMatrix4(matrix);
  const a = new Quaternion().setFromRotationMatrix(matrix);
  const b = new Quaternion().setFromRotationMatrix(twist(yaw).multiply(lean(-1.571)));
  const fall = ease(drop, 0.035, 0.986);
  const up = 4 * fall * (1 - fall);
  centre.lerp(new Vector3(x, y, z), fall);
  centre.x += side * up * (wedge ? 0.309 : 0.126);
  centre.y -= up * (wedge ? 0.196 : 0.251);
  centre.z += 0.139 * up;
  return move(centre.x, centre.y, centre.z)
    .multiply(new Matrix4().makeRotationFromQuaternion(a.slerp(b, fall)))
    .multiply(move(-pivot.x, -pivot.y, -pivot.z));
}

function flanking(c: StoneCue, frame: Matrix4, pivot: Vector3, side: number, high: boolean) {
  const h = high ? 1 : -1;
  const t = c.tick * 0.023 + h * 0.82 + side * 0.6;
  const sway = c.started * (1 - c.drop) * (1 - c.brace);
  const x =
    0.048 * sway * Math.sin(t) + c.fan * (high ? 0.083 : 0.348) + 0.099 * c.force + 0.046 * c.brace;
  const y = 0.085 * sway * Math.sin(t + 0.78) + c.brace * 0.289 + c.kick * 0.214;
  const z = h * (0.056 * sway * Math.cos(t) + 0.132 * c.force + c.fan * 0.067);
  const swing = 0.067 * sway * Math.sin(t + 0.5) + 0.114 * c.brace + 0.103 * c.fan;
  return frame
    .clone()
    .multiply(move(x * side, y, z))
    .multiply(turn(pivot, roll(side * h * swing).multiply(lean(-0.042 * Math.sin(t) * sway))));
}

function cheek(c: StoneCue, frame: Matrix4, pivot: Vector3, port: Vector3, side: number) {
  const t = c.tick * 0.029 + side;
  const loose = (1 - c.drop) * c.started;
  const rest = frame
    .clone()
    .multiply(
      move(
        side * (0.082 * c.force + 0.108 * c.fan),
        0.043 * Math.sin(t + 0.82) * loose + 0.254 * c.brace,
        0.057 * Math.sin(t) * loose,
      ),
    );
  const draw = c.cross;
  if (!draw) return rest;
  // The point on the front groove is offset from the middle of the stone.
  const anchor = port.clone().add(new Vector3(-side * 0.095, 0.15 + c.recoil * 0.22, 0));
  const at = pivot.clone().applyMatrix4(rest).lerp(anchor, draw);
  at.y += 0.335 * Math.sin(Math.PI * draw);
  const rotation = new Quaternion().setFromRotationMatrix(rest).slerp(new Quaternion(), draw);
  return move(at.x, at.y, at.z)
    .multiply(new Matrix4().makeRotationFromQuaternion(rotation))
    .multiply(move(-pivot.x, -pivot.y, -pivot.z));
}

export function place(c: StoneCue, bearings: Bearings) {
  const frame = body(c);
  const result: Transforms = new Map();
  result.set('Socket', frame);
  result.set('Seal', frame.clone().multiply(move(0, c.kick * 0.046, 0)));
  result.set(
    'Halo',
    lean(0.264 + 0.016 * Math.sin(c.tick * 0.019)).multiply(
      twist(0.0054 * c.tick + 0.375 * c.force),
    ),
  );
  for (const [side, s] of [
    ['West', -1],
    ['East', 1],
  ] as const) {
    for (const [part, h] of [
      ['Crown', 1],
      ['Foot', -1],
    ] as const) {
      const key = part + side;
      result.set(key, frame.clone().multiply(plate(c, bearings.get(key)!, s, h)));
    }
    for (const part of ['Upper', 'Cheek', 'Lower']) {
      const key = part + side;
      const pivot = bearings.get(key)!;
      const rest =
        part === 'Cheek'
          ? cheek(c, frame, pivot, bearings.get('Cross' + side)!, s)
          : flanking(c, frame, pivot, s, part === 'Upper');
      result.set(key, c.drop > 0 && part !== 'Upper' ? spill(rest, pivot, key, s, c.drop) : rest);
    }
  }
  return result;
}
