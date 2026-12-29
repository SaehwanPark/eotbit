import { Vector3 } from 'three';
import { rest } from './fitData';
import {
  align,
  deg,
  ease,
  X,
  rotation,
  saturate,
  sidePoint,
  sides,
  travel,
  turn,
  Y,
  type Foot,
  type Pose,
} from './pose';
import { bend, hipOffset, legs, place, type Frames } from './joints';

// Signed distance to the lower convex hull measured on the actual boot.
// The active point moves from the heel to the forefoot during toe-off.
export function soleHeight(pitch: number) {
  const s = Math.sin(pitch * deg),
    c = Math.cos(pitch * deg);
  let height = -Infinity;
  for (const [y, z] of rest.sole) height = Math.max(height, -s * y - c * z);
  return height;
}

export function toeRoll(pitch: number) {
  // No-slip rolling distance of the last, integrating around its changing contact.
  let along = 0,
    previous = 0;
  const steps = Math.ceil(Math.abs(pitch) / 4);
  for (let i = 1; i <= steps; i++) {
    const current = (pitch * i) / steps;
    along += soleHeight((previous + current) * 0.5) * (current - previous) * deg;
    previous = current;
  }
  return along;
}

export const ankle = (step: Foot) =>
  new Vector3(step.x, step.y, soleHeight(step.pitch) + step.clearance + (step.floor ?? 0));

export function settle(p: Pose) {
  const q = rotation(p.hips);
  let height = p.seat.z;
  for (const { slot } of sides) {
    const limb = legs[slot]!;
    const foot = ankle(p.feet[slot]);
    const offset = hipOffset(q, slot);
    const radius = limb.upper + limb.lower - 0.002;
    const h2 = (foot.x - p.seat.x - offset.x) ** 2 + (foot.y - p.seat.y - offset.y) ** 2;
    height = Math.min(height, foot.z - offset.z + Math.sqrt(Math.max(0, radius * radius - h2)));
  }
  const lower = p.seat.z - height;
  p.grip.z -= lower;
  p.seat.z = height;
  return lower;
}

export function connectLegs(p: Pose, frames: Frames) {
  const pelvis = frames.get('Pelvis')!;
  const hips = rotation(p.hips);
  const inverse = hips.clone().invert();
  for (const { sign, id, slot } of sides) {
    const { a, b, c, base, end, upper, lower } = legs[slot]!;
    const step = p.feet[slot];
    const foot = ankle(step);
    const start = a.clone().applyMatrix4(pelvis);
    const back = travel(Y, turn(step.aim));
    const { joint } = bend(start, foot, back.clone().negate(), upper, lower);
    const femur = start.clone().sub(joint).normalize();
    const across = travel(X, turn(step.aim));
    const guide = femur
      .clone()
      .cross(across)
      .lerp(back, ease(-0.03, 0.15, femur.z));
    const thigh = align(femur, guide).multiply(base);
    // With a recovered heel the shin can pass through horizontal. Projecting
    // world-back onto it there reverses the shin by half a turn. Transport
    // the knee's transverse axis until the shin is upright again.
    const shank = joint.clone().sub(foot).normalize();

    const facing = shank
      .clone()
      .cross(across)
      .lerp(back, ease(0.1, 0.365, shank.z));
    const shin = align(shank, facing).multiply(end);
    const angle = thigh.clone().slerp(shin, 0.56);
    frames.set('Thigh.' + id, place(a, start, thigh));
    frames.set('Knee.' + id, place(b, joint, angle));
    frames.set('Shin.' + id, place(b, joint, shin));
    frames.set('Foot.' + id, place(c, foot, turn(step.yaw - sign * 7.5, step.pitch)));

    // The leather saddle slides under the waist plate when the hip closes.
    const down = joint.clone().sub(start).normalize();
    const rel = travel(down, inverse);
    const flex = Math.max(0, -rel.y - 0.04);
    frames.set('Rider.' + id, place(a, start.clone().addScaledVector(down, 0.052 * flex), thigh));
    const pivot = sidePoint([0.137, 0.008, 1.208], sign);
    const open = saturate(Math.abs(rel.y + 0.07) + Math.abs(rel.x - sign * 0.14));
    const flare = turn(0, 0, -sign * (open * 2.1 + flex * 5.4 + p.leaves[slot]));
    const orientation = hips.clone().slerp(thigh, 0.17).multiply(flare);
    frames.set('HipFlap.' + id, place(pivot, pivot.clone().applyMatrix4(pelvis), orientation));
    // A rear leaf fans out from its rivet under the belt. The front
    // saddle's pivot would pull its edge through the seat when crouching.
    const pin = sidePoint(rest.skirtPin, sign);
    const skirt = hips.clone().multiply(turn(0, 12 * open, -sign * 5 * open));
    frames.set('Skirt.' + id, place(pin, pin.clone().applyMatrix4(pelvis), skirt));
  }
}
