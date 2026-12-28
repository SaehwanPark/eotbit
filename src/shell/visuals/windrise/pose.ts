// Poses are authored in the same metre space as the Blender collections.
// +X is anatomical left, -Y is forward. Angles on the sheets are in degrees.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { paint } from './fitData';

export const X = new Vector3(1, 0, 0);
export const Y = new Vector3(0, 1, 0);
export const Z = new Vector3(0, 0, 1);
export const deg = Math.PI / 180;
export const sides = [
  { sign: 1, id: 'L', slot: 0 },
  { sign: -1, id: 'R', slot: 1 },
] as const;
export type Side = (typeof sides)[number];
export type Triple = readonly [number, number, number];
export type Foot = {
  x: number;
  y: number;
  clearance: number;
  floor?: number;
  yaw: number;
  pitch: number;
  aim: number;
};
export type Reach = { forward: number; lift: number; pole: Vector3 };
export type Pose = {
  seat: Vector3;
  hips: Vector3;
  ribs: Vector3;
  look: Vector3;
  feet: [Foot, Foot];
  leaves: [number, number];
  grip: Vector3;
  sword: Quaternion;
  arms: [Reach, Reach];
  draft: Vector3;
  runFold: number;
  cutFold: number;
  firstFold: number;
  firstTurn: number;
  length: number;
  power: number;
};

export const saturate = (v: number) => Math.max(0, Math.min(1, v));
export function ease(a: number, b: number, value: number) {
  const t = saturate((value - a) / (b - a));
  return t * t * (3 - 2 * t);
}
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function turn(yaw = 0, lean = 0, bank = 0) {
  return new Quaternion()
    .setFromAxisAngle(Z, yaw * deg)
    .multiply(new Quaternion().setFromAxisAngle(X, lean * deg))
    .multiply(new Quaternion().setFromAxisAngle(Y, bank * deg));
}

export const rotation = (angles: Vector3) => turn(angles.x, angles.y, angles.z);
export const sidePoint = (v: Triple, sign: number) => new Vector3(sign * v[0], v[1], v[2]);
export const travel = (v: Vector3, q: Quaternion) => v.clone().applyQuaternion(q);

export function align(up: Vector3, back: Vector3) {
  const z = up.clone().normalize();
  const x = back.clone().cross(z);
  if (x.lengthSq() < 1e-10) x.copy(Math.abs(z.x) < 0.9 ? X : Y).cross(z);
  x.normalize();
  const y = z.clone().cross(x);
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));
}

export function blade(direction: Triple, roll = 0) {
  const forward = new Vector3(...direction).normalize();
  const normal = forward.clone().cross(Math.abs(forward.x) > 0.99277 ? Z : X);
  return align(forward, normal).multiply(turn(roll));
}

export function foot([x, y, clearance, yaw, pitch, aim]: readonly [
  number,
  number,
  number,
  number,
  number,
  number,
]): Foot {
  return { x, y, clearance, yaw, pitch, aim };
}
export function reach([forward, lift, pole]: readonly [number, number, Triple]): Reach {
  return { forward, lift, pole: new Vector3(...pole) };
}
export function study(name: keyof typeof paint): Pose {
  const s = paint[name];
  return {
    seat: new Vector3(...s.seat),
    hips: new Vector3(...s.hips),
    ribs: new Vector3(...s.ribs),
    look: new Vector3(...s.look),
    feet: [foot(s.feet[0]), foot(s.feet[1])],
    leaves: [...s.leaves],
    grip: new Vector3(...s.grip),
    sword: blade(s.edge, s.guard_roll),
    arms: [reach(s.arms[0]), reach(s.arms[1])],
    draft: new Vector3(...s.draft),
    cutFold: Number(name === 'low'),
    firstFold: 0,
    firstTurn: 0,
    runFold: Number(name === 'sprint'),
    length: s.length,
    power: s.power,
  };
}

// Blend the contact landmarks before solving, never the skinned positions.
// Different timings let the pelvis lead the ribs, arms, blade and hem.
export function blend(
  a: Pose,
  b: Pose,
  seat: number,
  rib = seat,
  grip = rib,
  edge = grip,
  feet = seat,
  cloth = rib,
): Pose {
  function step(i: 0 | 1): Foot {
    const l = a.feet[i],
      r = b.feet[i];
    return {
      x: mix(l.x, r.x, feet),
      y: mix(l.y, r.y, feet),
      clearance: mix(l.clearance, r.clearance, feet),
      yaw: mix(l.yaw, r.yaw, feet),
      pitch: mix(l.pitch, r.pitch, feet),
      aim: mix(l.aim, r.aim, feet),
    };
  }
  function arm(i: 0 | 1): Reach {
    const l = a.arms[i],
      r = b.arms[i];
    return {
      forward: mix(l.forward, r.forward, rib),
      lift: mix(l.lift, r.lift, rib),
      pole: l.pole.clone().lerp(r.pole, grip),
    };
  }
  return {
    seat: a.seat.clone().lerp(b.seat, seat),
    hips: a.hips.clone().lerp(b.hips, seat),
    ribs: a.ribs.clone().lerp(b.ribs, rib),
    look: a.look.clone().lerp(b.look, rib),
    feet: [step(0), step(1)],
    leaves: [mix(a.leaves[0], b.leaves[0], feet), mix(a.leaves[1], b.leaves[1], feet)],
    grip: a.grip.clone().lerp(b.grip, grip),
    sword: a.sword.clone().slerp(b.sword, edge),
    arms: [arm(0), arm(1)],
    draft: a.draft.clone().lerp(b.draft, cloth),
    cutFold: mix(a.cutFold, b.cutFold, cloth),
    firstFold: mix(a.firstFold, b.firstFold, cloth),
    firstTurn: mix(a.firstTurn, b.firstTurn, rib),
    runFold: mix(a.runFold, b.runFold, cloth),
    length: mix(a.length, b.length, edge),
    power: mix(a.power, b.power, edge),
  };
}
