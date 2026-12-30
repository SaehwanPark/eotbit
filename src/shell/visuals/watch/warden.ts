import { Line3, type Object3D, type Quaternion, type Vector3 } from 'three';
import type { Polarity } from '../../../domain/combat/polarity';
import { Joints, forward, limb, mix, ramp, turn, vector, type Sign } from './joints';
import type { Action, Steps } from './steps';

const times = [0, 10, 21, 25, 29, 32, 36, 41, 51, 64];
// Interpolate the positions and the cut in time, rather than rotating a
// blade around an idle wrist. Monotone tangents preserve the two arrests.
function measure(age: number, keys: number[]) {
  const n = keys.length - 1;
  if (age <= 0) return keys[0]!;
  if (age >= times[n]!) return keys[n]!;
  const i = times.findIndex((t) => t > age) - 1;
  const gap = times[i + 1]! - times[i]!;
  const t = (age - times[i]!) / gap;
  function slope(j: number) {
    return (keys[j + 1]! - keys[j]!) / (times[j + 1]! - times[j]!);
  }
  function speed(j: number) {
    if (!j || j === n) return 0;
    const x = slope(j - 1),
      y = slope(j);
    return x * y > 0 ? (2 * x * y) / (x + y) : 0;
  }
  return (
    mix(keys[i]!, keys[i + 1]!, t * t * (3 - 2 * t)) +
    gap * t * (1 - t) * ((1 - t) * speed(i) - t * speed(i + 1))
  );
}

const shaftRest = turn(-0.235, 0.474);
const shaftInverse = shaftRest.clone().invert();
export const shaft = forward.clone().applyQuaternion(shaftRest);

// The steel begins after the quillon, 98 mm from the grip pivot
// (tools/art/rebuild/watch/edge.py). Resolve after posing this tick.
export function cuttingEdge(j: Joints, root: Object3D) {
  const hilt = j.point('Blade');
  const axis = shaft.clone().applyQuaternion(j.at('Blade').direction);
  root.updateMatrix();
  return new Line3(
    hilt.clone().addScaledVector(axis, 0.098),
    hilt.addScaledVector(axis, 1.18),
  ).applyMatrix4(root.matrix);
}

export function cut(age: number) {
  const line = (...keys: number[]) => measure(age, keys);
  return {
    brace: line(0, 0.693, 1, 1, 1, 1, 1, 0.937, 0.614, 0),
    shoulder: line(0, -0.405, -0.915, -0.804, -0.142, 0.447, 0.957, 1.073, 0.36, 0),
    twist: line(0, -0.16, -0.39, -0.23, 0.149, 0.4, 0.54, 0.46, 0.14, 0),
    shift: line(0, -0.061, -0.087, -0.041, 0.023, 0.091, 0.122, 0.13, 0.06, 0),
    down: line(0, 0.047, 0.129, 0.161, 0.188, 0.207, 0.224, 0.216, 0.083, 0),
    drive: line(0, -0.042, -0.067, -0.032, 0.065, 0.111, 0.135, 0.1, 0.028, 0),
    // World of the warden. His right is screen left in the front view.
    x: line(-0.355, -0.454, -0.557, -0.597, -0.485, -0.223, 0.301, 0.491, 0.055, -0.355),
    y: line(-0.424, -0.276, -0.092, -0.059, -0.035, -0.048, -0.084, -0.168, -0.356, -0.424),
    z: line(0.119, -0.021, -0.166, -0.016, 0.349, 0.633, 0.648, 0.47, 0.434, 0.119),
    yaw: line(-0.42, -0.993, -2.132, -1.932, -1.159, 0.166, 1.321, 1.972, 0.562, -0.42),
    pitch: line(0.44, 0.239, 0.006, -0.084, -0.071, -0.048, 0.135, 0.247, 0.541, 0.44),
    bank: line(-0.126, -0.784, -1.179, -1.297, -1.397, -1.453, -1.731, -1.96, -0.88, -0.126),
  };
}

// From the white patrol drawing. The point is above the shoulder on
// the gather. The sword-side boot lands at 25, the sternum at 32. The hips
// keep descending after the guard catches the sword.
function overhand(age: number): ReturnType<typeof cut> {
  const line = (...keys: number[]) => measure(age, keys);
  return {
    brace: line(0, 0.774, 1, 1, 1, 1, 1, 1, 0.653, 0),
    shoulder: line(0, -0.527, -1.018, -0.824, -0.196, 0.493, 0.953, 1.006, 0.392, 0),
    twist: line(0, -0.213, -0.371, -0.183, 0.172, 0.356, 0.474, 0.402, 0.094, 0),
    shift: line(0, 0.065, 0.046, -0.048, -0.142, -0.187, -0.221, -0.177, -0.048, 0),
    down: line(0, 0.062, 0.108, 0.143, 0.19, 0.236, 0.265, 0.231, 0.066, 0),
    drive: line(0, -0.067, -0.101, -0.046, 0.081, 0.168, 0.197, 0.142, 0.046, 0),
    x: line(-0.355, -0.479, -0.541, -0.576, -0.547, -0.298, 0.309, 0.507, 0.012, -0.355),
    y: line(-0.424, -0.143, 0.092, 0.097, 0.061, -0.044, -0.197, -0.259, -0.349, -0.424),
    z: line(0.119, 0.007, -0.197, 0.021, 0.352, 0.592, 0.624, 0.484, 0.399, 0.119),
    yaw: line(-0.42, -1.293, -2.314, -1.956, -1.047, 0.222, 1.345, 2.038, 0.442, -0.42),
    pitch: line(0.44, -0.178, -0.549, -0.583, -0.417, -0.064, 0.307, 0.354, 0.439, 0.44),
    bank: line(-0.126, -0.638, -0.92, -0.949, -0.984, -1.084, -1.163, -1.649, -0.949, -0.126),
  };
}

function feet(
  j: Joints,
  g: Steps,
  s: Sign,
  age: number,
  brace: number,
  walking: boolean,
  white: boolean,
) {
  const right = s < 0;
  const name = limb('Foot', s);
  const ankle = j.rest(name);
  // A rightward step brings the sword knee out from behind the
  // opposing cloak. Keep the other stance on the black patrol.
  const rear = white ? !right : right;
  const time = rear ? ramp(age, 1, 14) : ramp(age, 10, white ? 25 : 29);
  const transfer = time * (1 - ramp(age, rear ? 46 : 49, 64));
  const spread = white ? (right ? 0.433 : 0.201) : right ? 0.256 : 0.254;
  const stride = white ? (right ? 0.223 : -0.24) : right ? -0.181 : 0.257;
  ankle.x += s * transfer * spread;
  ankle.z += (right ? -0.034 : 0.041) + transfer * stride;
  const plant = g.step(name, ankle, right ? 0.5 : 0, 1 - brace);
  const step = walking ? 0 : Math.sin(transfer * Math.PI);
  plant.target.y += step * (rear ? 0.047 : 0.081);
  const sole = turn(
    s * (0.075 + transfer * (white ? (right ? 0.55 : 0.294) : right ? 0.416 : 0.037)),
    plant.roll * 0.835 + step * (rear ? 0.106 : -0.067),
    0,
  );
  if (white && rear) {
    // Rock about the toe of the actual sole, not the ankle. The far
    // edge starts to rise 205 mm ahead of the rest pivot (leg.py).
    const push = ramp(age, 21, 33) * (1 - ramp(age, 37, 46));
    const toe = vector(0.023, -0.139, 0.207);
    plant.target.add(toe.clone().applyQuaternion(sole));
    sole.multiply(turn(0, push * 0.279));
    plant.target.sub(toe.applyQuaternion(sole));
  }
  return { ankle: plant.target, sole };
}

function support(j: Joints, origin: Vector3, q: Quaternion, ankle: Vector3, s: Sign) {
  const hip = limb('Thigh', s),
    knee = limb('Calf', s),
    foot = limb('Foot', s);
  const r = j.span(hip, knee).length() + j.span(knee, foot).length() - 0.006;
  const a = j.span('Pelvis', hip).applyQuaternion(q).add(origin);
  const d = (a.x - ankle.x) ** 2 + (a.z - ankle.z) ** 2;
  origin.y = Math.min(origin.y, ankle.y + Math.sqrt(Math.max(0.319, r * r - d)) - (a.y - origin.y));
}

function leg(j: Joints, s: Sign, foot: ReturnType<typeof feet>, brace: number) {
  const hip = limb('Thigh', s),
    knee = limb('Calf', s);
  const pole = vector(s * (0.296 + 0.359 * brace), 0.06, 1);
  j.hinge(hip, knee, limb('Foot', s), foot.ankle, pole, s * (0.06 + 0.068 * brace));
  j.set(limb('Foot', s), foot.sole);
  // The bottom edge drapes over the thigh from its own centre of
  // rotation. At the waist the fixed vertices remain on the belt.
  const skirt = j.at(hip).direction.clone();
  const flap = limb('Tasset', s);
  const reach = j.point(knee).z - j.point(hip).z;
  skirt.premultiply(turn(-0.026 * s, -0.016 - ramp(reach, 0.03, 0.37) * 0.047, s * 0.009));
  j.set(flap, skirt, j.span(hip, flap).applyQuaternion(skirt).add(j.point(hip)));
}

// The seam moves with the collar. Successive folds receive the turn
// later, with less torque. The free end keeps travelling after a check.
function scarf(j: Joints, g: Steps, a: Action, twist: number, checked: boolean) {
  const pace = Math.max(g.run, a.charge);
  for (let i = 0; i < 7; i++) {
    const u = i / 6;
    const loose = ramp(i, -0.4, 3.8);
    const delay = a.wind - u * 8.3;
    const sail = ramp(delay, 6, 24) * (1 - ramp(delay, 34, 58));
    const gust = Math.max(pace, sail);
    const wave = 0.116 * a.time - 5.13 * u;
    const turnBack = checked ? ramp(delay, 32, 41) * (1 - ramp(delay, 44, 56)) : 0;
    const lag = 0.184 * cut(delay).shoulder - 0.16 * turnBack;
    const yaw = mix(twist, -0.913 + 0.317 * pace + lag + 0.174 * Math.sin(wave), loose);
    const pitch = 0.082 + loose * (0.23 + 0.24 * u + 0.724 * gust + 0.205 * Math.sin(wave - 1.21));
    // Twist around the long axis of the hanging weave, not the blade.
    const roll = loose * (0.26 * Math.sin(wave + 1.17) - 0.843 * gust + 0.23 * turnBack);
    const name = 'Fold' + i;
    const previous = j.at(name).direction;
    const next = previous.clone().slerp(turn(yaw, pitch).multiply(turn(roll)), 0.684 - u * 0.431);
    j.set(name, next);
  }
}

function plates(j: Joints, s: Sign) {
  const upper = j.at(limb('Upper', s)).direction;
  const shoulder = j.at('Breast').direction;
  j.set(limb('Cap', s), shoulder.clone().slerp(upper, 0.36));
  j.set(limb('Slide', s), shoulder.clone().slerp(upper, 0.708));
  const thigh = j.at(limb('Thigh', s)).direction;
  j.set(limb('Hip', s), j.at('Pelvis').direction.clone().slerp(thigh, 0.544));
  j.set(limb('Knee', s), j.at(limb('Calf', s)).direction.clone().slerp(thigh, 0.433));
}

export function warden(j: Joints, g: Steps, a: Action, checked = false, suit: Polarity = 'black') {
  const age = a.wind;
  const white = suit === 'white';
  const stroke = white ? overhand : cut;
  const c = stroke(age);
  // Load the sword-side boot first. The elbow opens away from the ribs,
  // then the hand carries the point up and out before the lateral cut.
  // Rejoin the shared stroke before contact, including its checked return.
  const load = white ? 0 : ramp(age, 1, 15) * (1 - ramp(age, 17, 28));
  const gather = white ? 0 : ramp(age, 2, 19) * (1 - ramp(age, 19, 30));
  const pointLift = white ? 0 : ramp(age, 5, 20) * (1 - ramp(age, 23, 31));
  c.shift -= 0.048 * load;
  c.drive -= 0.025 * load;
  c.shoulder += 0.135 * gather;
  c.x -= 0.082 * gather;
  c.y += 0.284 * gather;
  c.z += 0.058 * gather;
  c.pitch -= 0.52 * pointLift;
  c.yaw += 0.13 * pointLift;
  // Steel checked on the guard cannot keep sweeping through the torso.
  // The lead knee takes the weight. The hand recoils ahead of the shoulder.
  if (checked && age > 32 && age < 64) {
    const dt = age - 32;
    const touch = stroke(32),
      rest = stroke(64);
    const wrist = 1 - Math.max(0, 1 - dt / 7) ** 2;
    const fold = white ? ramp(dt, 1, 9) : ramp(dt, 0, 7);
    const loose = ramp(dt, 8, 32);
    const back = white
      ? {
          x: -0.414,
          y: 0.026,
          z: 0.226,
          yaw: -0.855,
          pitch: -0.686,
          bank: -0.594,
          shoulder: -0.174,
        }
      : {
          x: -0.436,
          y: 0.042,
          z: 0.195,
          yaw: -0.974,
          pitch: -0.118,
          bank: -0.727,
          shoulder: -0.212,
        };
    for (const key of ['x', 'y', 'z', 'yaw', 'pitch', 'bank', 'shoulder'] as const) {
      // At contact the grip gives along the steel first. One beat
      // later the point rises, clearing the check before the elbow folds.
      const pull = key === 'z' ? wrist : key === 'yaw' ? (white ? ramp(dt, 0, 8) : wrist) : fold;
      c[key] = mix(mix(touch[key], back[key], pull), rest[key], loose);
    }
  }
  const leaving = g.recovery(age, white ? 0.5 : 0);
  const stance = leaving ? mix(age, 64, leaving) : age;
  const brace = c.brace * (1 - leaving);
  const beat = Math.sin(a.time * 0.043);
  const charge = a.charge;
  const left = feet(j, g, 1, stance, brace, !!leaving, white);
  const right = feet(j, g, -1, stance, brace, !!leaving, white);
  const weight = g.weight * (1 - brace);
  const swing = Math.cos(g.phase * Math.PI * 2) * weight;
  const lift = -Math.cos(4 * Math.PI * (g.phase - 0.113)) * weight;
  const breath = 0.0047 * beat;
  const hips = turn(
    c.twist * (1 - leaving) + swing * 0.089,
    0.021 - 0.054 * c.down,
    swing * 0.052 + c.shift * 0.214,
  );
  const origin = vector(
    c.shift * (1 - leaving) + 0.037 * swing,
    0.952 - c.down * (1 - leaving) - 0.109 * a.stagger - 0.044 * charge + breath + 0.036 * lift,
    c.drive * (1 - leaving) - 0.019 - 0.023 * charge,
  );
  support(j, origin, hips, left.ankle, 1);
  support(j, origin, hips, right.ankle, -1);
  j.set('Pelvis', hips, origin);
  leg(j, -1, right, brace);
  leg(j, 1, left, brace);

  const lean =
    0.078 +
    0.148 * g.run * weight +
    (a.rushing ? 0.164 : 0.273) * charge +
    (white ? 0.223 : 0.169) * c.brace +
    0.338 * a.stagger -
    0.202 * a.hit;
  const breast = turn(
    c.shoulder - 0.117 * swing - 0.223 * charge,
    lean,
    -c.shift * 0.762 + 0.077 * swing + 0.18 * a.hit,
  );
  j.set('Breast', breast);
  scarf(j, g, a, c.shoulder, checked);
  j.set(
    'Head',
    turn(
      0.21 * c.shoulder + 0.124 * a.scan + 0.095 * load,
      0.031 + 0.146 * c.brace + lean * 0.206 + 0.22 * a.stagger - 0.142 * a.hit,
      -0.048 * swing,
    ),
  );
  const neck = j.point('Head');
  const raise = weight * mix(0.07, 0.183, g.run);
  const hand = j.point('UpperR');
  const wish = vector(
    mix(c.x, -0.394, charge),
    neck.y - 0.16 + c.y + raise + 0.058 * swing + 0.14 * charge,
    mix(c.z - swing * 0.201, 0.417, charge) + g.run * weight * 0.048,
  );
  wish.y += 0.148 * a.stagger;
  wish.z += 0.184 * a.stagger;
  // The hips can still be driving forward as the wrist yields. Keep
  // space in front of the shoulder so the elbow never folds through it.
  if (white && checked && age > 32) wish.z = Math.max(wish.z, hand.z + 0.201 * c.brace);
  // The blade and grip share this hand frame through the entire recovery.
  const swingArm = wish.clone().sub(hand);
  if (swingArm.length() > 0.48) wish.copy(hand).add(swingArm.setLength(0.48));
  j.hinge('UpperR', 'ForeR', 'HandR', wish, vector(-0.97, -0.617, -0.481), -0.102 * c.brace);
  const point = turn(
    mix(c.yaw - swing * 0.13, -0.055, charge),
    mix(c.pitch - 0.17 * weight + 0.053 * swing, 0.083, charge),
    mix(c.bank, -0.584, charge),
  );
  j.set('HandR', point.multiply(shaftInverse));
  j.follow('Blade');
  const other = j.point('UpperL');
  const counter = vector(
    0.119 + (white ? -0.074 : 0.134) * c.brace,
    -0.431 + raise + 0.124 * c.brace + 0.126 * a.stagger,
    0.122 + 0.23 * swing - 0.202 * c.brace - 0.213 * charge,
  )
    .applyQuaternion(breast)
    .add(other);
  counter.z += 0.281 * ramp(-c.shoulder, 0, 0.8);
  counter.x += (white ? 0.046 : 0.177) * ramp(c.shoulder, 0, 0.8);
  if (white) {
    // Pull the free hand back past the hip plate, never through its hinge.
    const pull = ramp(age, 23, 31) * c.brace;
    counter.x += 0.244 * pull;
    counter.y -= 0.008 * pull;
    counter.z -= 0.095 * pull;
  }
  j.hinge('UpperL', 'ForeL', 'HandL', counter, vector(0.764, -0.17, -0.787));
  const relax = j
    .at('ForeL')
    .direction.clone()
    .multiply(turn(-0.091, 0.071 + 0.119 * swing, -0.109));
  j.set('HandL', relax);
  if (white) {
    plates(j, -1);
    plates(j, 1);
  }
}
