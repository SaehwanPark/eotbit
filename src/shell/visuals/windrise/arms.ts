import { Matrix4, Quaternion, Vector3 } from 'three';
import { rest } from './fitData';
import {
  align,
  deg,
  ease,
  sidePoint,
  sides,
  travel,
  turn,
  X,
  Y,
  Z,
  type Pose,
  type Side,
} from './pose';
import { arms, bend, place, type Frames } from './joints';

const middle = new Vector3(),
  mouth = new Vector3(0, 0, rest.mouth);
const mount = new Quaternion().setFromAxisAngle(X, -Math.PI / 2);

// The gauntlet rotates about its own palm. Wrist and hand never have separate
// targets. Resolve their shared position against the bend of the elbow.
function hold(p: Pose, side: Side, rib: Matrix4, twist?: Swivel) {
  const { slot, sign } = side;
  const { a, c, upper, lower } = arms[slot]!;
  const { forward, lift, pole } = p.arms[slot];
  const top = a
    .clone()
    .add(new Vector3(-sign * 0.14 * forward, -forward, lift))
    .applyMatrix4(rib);
  const centre = sidePoint(rest.palm, sign);
  const palm = travel(Z, p.sword)
    .multiplyScalar((-sign * rest.spacing) / 2)
    .add(p.grip);
  const radius = c.clone().sub(centre);
  const bias = 0.58 * Math.atan2(radius.x, radius.z);
  const inverse = p.sword.clone().invert();
  let solution = bend(top, palm, pole, upper, lower + radius.length());
  const wrist = new Vector3(),
    rotation = new Quaternion();
  for (let i = 0; i < 7; i++) {
    const aim = solution.joint.clone().sub(palm).applyQuaternion(inverse);
    const roll = Math.atan2(-aim.x, aim.y) + bias;
    rotation.copy(p.sword).multiply(new Quaternion().setFromAxisAngle(Z, roll)).multiply(mount);
    if (twist) rotation.copy(twist.preview('Hand.' + side.id, Y, rotation, 26));
    wrist.copy(radius).applyQuaternion(rotation).add(palm);
    solution = bend(top, wrist, pole, upper, lower);
  }
  return { ...solution, wrist, top, palm, rotation, centre };
}

// Four points along the rolled inner edge of the upper plate, in bind space.
// The padded collar is round in plan and narrows above and below its ridge.
// Slide only this plate across its saddle after the hinge has finished turning.
const innerRim = [
  [0.138, -0.086, 1.578],
  [0.142, -0.081, 1.591],
  [0.153, 0.068, 1.621],
  [0.161, 0.05, 1.635],
] as const;

function clearCollar(frame: Matrix4, rib: Matrix4, sign: number) {
  const local = rib.clone().invert().multiply(frame);
  let slide = 0;
  for (const sample of innerRim) {
    const { x, y, z } = sidePoint(sample, sign).applyMatrix4(local);
    const width = 0.171 * Math.sqrt(Math.max(0, 1 - (y / 0.17) ** 2));
    const ridge = 0.173 - 25 * (z - 1.61) ** 2;
    slide = Math.max(slide, Math.min(width, ridge) - sign * x);
  }
  if (slide > 0) {
    const across = X.clone().transformDirection(rib);
    const anchor = new Vector3().setFromMatrixPosition(frame);
    frame.setPosition(anchor.addScaledVector(across, sign * Math.min(slide, 0.034)));
  }
}

function lames(
  frames: Frames,
  side: Side,
  rib: Matrix4,
  q: Quaternion,
  swing: Quaternion,
  forward: number,
  top: Vector3,
  joint: Vector3,
  twist?: Swivel,
) {
  const { id, sign, slot } = side;
  const pivot = arms[slot]!.a;
  const local = joint.clone().sub(top).normalize().applyQuaternion(q.clone().invert());
  const reach = Math.max(0, -local.y);
  const lift = ease(-0.19, 0.78, local.z);
  for (const [name, f] of [
    ['Clavicle', 0.34],
    ['Outer', 0.63],
    ['Inner', 0.86],
  ] as const) {
    const centre = pivot
      .clone()
      .applyMatrix4(rib)
      .lerp(top, name === 'Clavicle' ? 0.86 : 1);
    // Keep the rear hinge just clear of the padded armhole while the
    // shoulder reaches forward. The lower leaves still follow the arm.
    if (name === 'Clavicle')
      centre.addScaledVector(travel(new Vector3(sign * 0.17, 0.16, 0), q), Math.max(0, forward));
    centre.addScaledVector(
      travel(new Vector3(sign * (0.042 + 0.031 * reach), 0.038 - 0.032 * reach, -0.017), q),
      lift,
    );
    centre.addScaledVector(
      travel(X, q),
      sign * (0.006 + 0.006 * Math.max(0, local.z + 0.52)) * (1 - lift),
    );
    const hinge = q.clone().slerp(swing, Math.min(1, f * 1.095) * (1 - lift));
    hinge.multiply(turn(0, 10 * lift, sign * (64 + 19 * f) * lift));
    const plate = name + '.' + id;
    const frame = place(pivot, centre, twist ? twist.guard(plate, hinge) : hinge);
    if (name === 'Clavicle') clearCollar(frame, rib, sign);
    frames.set(plate, frame);
  }
}

// The two useful roll references (elbow plane and gauntlet) can cross
// the antipode. Carry the last frame along the changing limb axis first,
// then admit the twist the leather can follow. Endpoints stay exact.
export class Swivel {
  private last = new Map<string, Quaternion>();
  guard(name: string, goal: Quaternion) {
    // Shoulder plates lift off their articulated saddle and settle later
    // than the upper arm. Each remains attached to its steering pivot.
    const prev = this.last.get(name);
    if (prev) goal.copy(prev.clone().rotateTowards(goal, 31 * deg));
    this.last.set(name, goal);
    return goal;
  }
  preview(name: string, axis: Vector3, goal: Quaternion, limit: number) {
    const previous = this.last.get(name);
    let next = goal;
    if (previous) {
      const from = travel(axis, previous),
        to = travel(axis, goal);
      const moved = new Quaternion().setFromUnitVectors(from, to).multiply(previous);
      next = moved.rotateTowards(goal, limit * deg);
    }
    return next;
  }
  carry(name: string, axis: Vector3, goal: Quaternion, limit: number) {
    const next = this.preview(name, axis, goal, limit);
    this.last.set(name, next);
    return next;
  }
}

// The winding, quillons and pommel pass the waist at different times.
// Sweep their centres past the measured section of the coat in rib space.
// Restrict the correction to the horizontal plane so the edge keeps its
// clearance above the floor. The IK below still binds the two palms together.
const spans = [
  [-0.196, 0.018],
  [-0.16, 0.026],
  [-0.083, 0.075],
  [0, 0.036],
  [0.083, 0.075],
  [0.17, 0.056],
] as const;
function passPlate(p: Pose, rib: Matrix4, q: Quaternion) {
  const inv = rib.clone().invert();
  const centre = p.grip.clone().applyMatrix4(inv);
  const axis = travel(Z, p.sword).transformDirection(inv);
  const ahead = travel(Y, q);
  ahead.z = 0;
  ahead.normalize();
  let amount = 0;
  for (const [d, r] of spans) {
    const at = centre.clone().addScaledVector(axis, d);
    const across = Math.abs(at.x);
    const h = at.z;
    if (at.y < -0.27 || across > 0.35 + r || h > 1.745 + r || h < 0.85 - r) continue;
    const chest = 0.13 + 0.05 * ease(1.27, 1.454, h);
    const collar =
      0.139 * ease(1.349, 1.468, h) * ease(1.756, 1.59, h) * ease(0.33 + r, 0.222, across);
    const arch =
      chest * Math.sqrt(Math.max(0, 1 - (across / (0.201 + r)) ** 2)) * ease(1.693 + r, 1.568, h);
    const shell = Math.max(arch, collar);
    if (shell > 0) amount = Math.max(amount, (at.y + shell + r + 0.009) * ease(0.92, 1.07, h));
  }
  if (amount > 0) p.grip.addScaledVector(ahead, -amount / Math.max(0.65, travel(Y, q).dot(ahead)));
}

export function connectArms(p: Pose, frames: Frames, q: Quaternion, twist?: Swivel) {
  const rib = frames.get('Rib')!;
  if (twist) passPlate(p, rib, q);
  let correction = 0;
  let hands = sides.map((s) => hold(p, s, rib, twist));
  // On blended transitions move the entire weapon into the common reach
  // volume rather than scaling either arm or letting a hand leave the grip.
  for (let i = 0; i < 7; i++) {
    const outside = hands.reduce((a, b) => (a.slack > b.slack ? a : b));
    if (outside.slack <= -0.0004) break;
    const pull = outside.slack + 0.0008;
    correction += pull;
    p.grip.addScaledVector(outside.top.clone().sub(outside.wrist).normalize(), pull);
    hands = sides.map((s) => hold(p, s, rib, twist));
  }
  const sword = place(middle, p.grip, p.sword);
  frames.set('Sword', sword);
  frames.set(
    'Blade',
    place(mouth, mouth.clone().applyMatrix4(sword), p.sword, new Vector3(1, 1, p.length)),
  );
  for (const side of sides) {
    const { id, slot } = side;
    const { a, b, c, base, end } = arms[slot]!;
    const { top, joint, wrist, centre, palm, rotation } = hands[slot]!;
    twist?.carry('Hand.' + id, Y, rotation, 26);
    const down = travel(a.clone().sub(b).normalize(), q);
    const upperAxis = top.clone().sub(joint).normalize();
    const swing = new Quaternion().setFromUnitVectors(down, upperAxis).multiply(q);
    const hinge = joint.clone().sub(top.clone().lerp(wrist, 0.5));
    const arm = swing.clone().slerp(align(upperAxis, hinge).multiply(base), 0.61);
    const upper = twist ? twist.carry('Sleeve.' + id, a.clone().sub(b).normalize(), arm, 14) : arm;
    const lowerAxis = joint.clone().sub(wrist);
    const aligned = align(lowerAxis, hinge).multiply(end);
    const pronated = align(lowerAxis, travel(Y, rotation)).multiply(end);
    const sleeve = aligned.slerp(pronated, 0.27);
    const lower = twist
      ? twist.carry('Forearm.' + id, b.clone().sub(c).normalize(), sleeve, 18)
      : sleeve;
    const forearm = place(b, joint, lower);
    frames.set('Sleeve.' + id, place(a, top, upper));
    frames.set('Fold.' + id, place(b, joint, upper.clone().slerp(lower, 0.49)));
    frames.set('Forearm.' + id, forearm);
    frames.set('Couter.' + id, forearm);
    frames.set('Hand.' + id, place(centre, palm, rotation));
    lames(frames, side, rib, q, swing, p.arms[slot].forward, top, joint, twist);
  }
  return {
    correction,
    wrists: hands.map((h) => travel(Z, h.rotation).angleTo(h.joint.clone().sub(h.wrist)) / deg),
    slack: hands.map((h) => h.slack),
  };
}
