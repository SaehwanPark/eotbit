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

function arrestPulse(c: StoneCue, peak: number, release: number, begin = 0) {
  return c.arrest === null ? 0 : ease(c.arrest, begin, peak) * (1 - ease(c.arrest, peak, release));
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
  // Turn about the vertical through the bore. The shoulder now shows its
  // depth as the low edge swings through, without lowering that edge or
  // steering a live beam. The waiting gate squares up before the first fan.
  const yaw = -0.49 * c.drop - 0.16 * (1 - c.started) * loose;
  return move(0, 0, z).multiply(twist(yaw)).multiply(lean(pitch)).multiply(roll(angle));
}

function plate(c: StoneCue, pivot: Vector3, s: number, h: number) {
  const fan = h < 0 ? c.fan : 0;
  // Clearance is taken up before rotation. During the last 30 beam ticks
  // only the four outer stones lean, leaving the aperture on the shot line.
  const bow = c.brace * (1 - c.drop);
  const load = c.force * (1 - bow);
  const draw = c.opening ? load : 0;
  const yieldAtRim = arrestPulse(c, 4, 14);
  // After the lower stone takes the weight, yield only at the upper
  // tenons. Rotating the entire assembly would lift its low corner.
  const settle = h > 0 ? arrestPulse(c, 18, 23, 15) : 0;
  const pull =
    bow * 0.073 + load * 0.033 + fan * 0.142 + c.shock * 0.028 + draw * 0.047 + yieldAtRim * 0.082;
  const lift = bow * 0.056 + load * 0.022 + c.kick * 0.013 + draw * 0.029 + yieldAtRim * 0.034;
  const open =
    bow * 0.019 +
    load * 0.019 +
    fan * 0.148 +
    (h > 0 ? c.fan * 0.012 : 0) +
    draw * 0.021 +
    yieldAtRim * 0.051;
  const backward = c.kick * 0.047 + c.strike * 0.021 - c.impact * 0.055 * (1 - c.drop);
  const recoil = (c.opening ? 0.042 * c.kick : 0) + yieldAtRim * (h === 1 ? 0.097 : 0.054);
  const local = move(s * pull, backward + recoil - 0.063 * settle, h * lift).multiply(
    turn(pivot, roll(s * h * open + 0.036 * settle)),
  );
  const { lift: rise, recoil: impact } = c.threshold;
  if (rise || impact) {
    if (h > 0 && c.expandedCrown) {
      // Slide off the circular seat, then tip both slabs away from the
      // player about their tenons. The split stays over the bore.
      const tilt = rise * rise;
      const hinge = lean(-0.29 * tilt).multiply(roll(-s * 0.012 * rise));
      local.premultiply(
        move(s * 0.098 * rise, 0.22 * tilt + 0.042 * impact, 0.17 * rise + 0.053 * impact).multiply(
          turn(pivot, hinge),
        ),
      );
    } else {
      const crown = h > 0;
      local.premultiply(
        move(
          s * rise * (crown ? 0.31 : 0.19),
          0.16 * rise + 0.112 * impact,
          (crown ? 0.5 : 0.054) * rise + (crown ? 0.053 : 0.022) * impact,
        ).multiply(turn(pivot, roll(s * h * rise * (crown ? 0.388 : 0.114)))),
      );
    }
  }
  return c.beam ? lean(-0.16 * bow).multiply(local) : local;
}

function spill(matrix: Matrix4, pivot: Vector3, name: string, side: number, drop: number) {
  const wedge = name.startsWith('Cheek');
  const west = side < 0;
  // Turn the wide faces parallel to the dais without crowding the low
  // corner or the approach to the exposed aperture.
  const x = wedge ? side * 1.81 : west ? -2.17 : 0.614;
  const y = wedge ? (west ? -1.013 : -0.47) : west ? 0.346 : -0.747;
  const z = wedge ? -2.048 : -2.027;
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
    0.048 * sway * Math.sin(t) +
    c.fan * (high ? 0.083 : 0.348) +
    0.099 * c.force +
    0.046 * c.brace +
    c.spread * (high ? 0.319 : 0.204);
  const y = 0.085 * sway * Math.sin(t + 0.78) + c.brace * 0.289 + c.kick * 0.214;
  const z =
    h * (0.056 * sway * Math.cos(t) + 0.132 * c.force + c.fan * 0.067) +
    c.spread * (high ? 0.127 : -0.044);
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
        side * (0.082 * c.force + 0.108 * c.fan + 0.263 * c.spread),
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

// Delay, west stop and east stop in ticks after the checked rush.
const stops = {
  Lower: [3, 24, 27],
  Cheek: [6, 30, 34],
  Upper: [1, 32, 36],
} as const;

// The suspended stones have momentum of their own. Their stops cannot
// inherit the body's curve.
function satellite(
  c: StoneCue,
  frame: Matrix4,
  pivot: Vector3,
  bearings: Bearings,
  part: keyof typeof stops,
  side: number,
) {
  const upper = part === 'Upper';
  const wedge = part === 'Cheek';
  const west = side < 0;
  const age = c.arrest;
  const [delay, westStop, eastStop] = stops[part];
  const lag = west ? westStop : eastStop;
  const fall = age === null ? c.drop : ease(age, delay, lag);
  const carry = arrestPulse(c, 7, lag);
  // Keep the fragments clear of the corner as it swings across. The
  // upper pair briefly hangs high before returning to the tilted crown.
  const local = age === null ? c : { ...c, drop: fall };
  const anchor = age === null ? frame : body(local);
  const rest = wedge
    ? cheek(local, anchor, pivot, bearings.get('Cross' + (west ? 'West' : 'East'))!, side)
    : flanking(local, anchor, pivot, side, upper);
  const { drift } = c.threshold;
  if (drift) {
    const reach = upper ? 0.81 : wedge ? 0.68 : 0.55;
    const height = upper ? 0.52 : wedge ? 0.28 : 0.29;
    rest.premultiply(move(side * reach * drift, -0.19 * drift, height * drift));
    rest.multiply(turn(pivot, roll(side * drift * (upper ? 0.361 : wedge ? 0.128 : -0.42))));
  }
  if (carry > 0) {
    rest.premultiply(
      move(side * carry * (upper ? 0.41 : 0.48), -0.342 * carry, carry * (upper ? 0.233 : 0.13)),
    );
    rest.multiply(
      turn(pivot, roll(side * carry * (upper ? 0.34 : 0.21)).multiply(lean(-carry * 0.17))),
    );
  }
  if (upper && !west && age !== null) {
    // Clear the upper point before the crown passes underneath.
    const pass = ease(age, 5, 12) * (1 - ease(age, 20, lag));
    rest.premultiply(move(0.512 * pass, 0, 0));
  }
  if (upper || !fall) return rest;
  const stone = spill(rest, pivot, part, side, fall);
  // On the first checked rush the long east point sweeps past the loose
  // wedge. Let it clear the shoulder before it settles on its old mark.
  if (c.expandedCrown && !west && wedge && age !== null)
    stone.premultiply(move(0.36 * arrestPulse(c, 16, 23, 9), 0, 0));
  if (west && !wedge && carry > 0)
    stone.premultiply(move(-0.296 * arrestPulse(c, 16, 24, 9), 0, 0));
  return stone;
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
    for (const part of ['Upper', 'Cheek', 'Lower'] as const) {
      const key = part + side;
      const pivot = bearings.get(key)!;
      result.set(key, satellite(c, frame, pivot, bearings, part, s));
    }
  }
  return result;
}
