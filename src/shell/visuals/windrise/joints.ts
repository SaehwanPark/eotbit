import { Matrix4, Quaternion, Vector3 } from 'three';
import { align, rotation, sidePoint, travel, Y, type Pose } from './pose';
import { rest } from './fitData';

export type Frames = Map<string, Matrix4>;
const centre = new Vector3(...rest.centre),
  waist = new Vector3(...rest.belt),
  chest = new Vector3(...rest.chest),
  chin = new Vector3(...rest.chin);
export function place(pivot: Vector3, target: Vector3, q: Quaternion, scale?: Vector3) {
  const frame = new Matrix4().makeRotationFromQuaternion(q);
  if (scale) frame.scale(scale);
  return frame.setPosition(target.clone().sub(pivot.clone().applyMatrix4(frame)));
}

export function torso(pose: Pose, frames: Frames) {
  const hips = rotation(pose.hips),
    ribs = rotation(pose.ribs);
  const pelvis = place(centre, pose.seat, hips);
  const spine = place(waist, waist.clone().applyMatrix4(pelvis), hips.clone().slerp(ribs, 0.55));
  const rib = place(chest, chest.clone().applyMatrix4(spine), ribs);
  const head = place(chin, chin.clone().applyMatrix4(rib), rotation(pose.look));
  frames
    .set('Pelvis', pelvis)
    .set('Waist', pelvis)
    .set('Spine', spine)
    .set('Rib', rib)
    .set('Head', head);
  return { hips, ribs, pelvis, rib };
}

export function span(a: Vector3, b: Vector3, c: Vector3) {
  const upper = a.distanceTo(b),
    lower = b.distanceTo(c);
  const base = align(a.clone().sub(b), Y).invert();
  const end = align(b.clone().sub(c), Y).invert();
  return { a, b, c, upper, lower, base, end };
}

export const legs = [1, -1].map((s) =>
  span(sidePoint(rest.hip, s), sidePoint(rest.knee, s), sidePoint(rest.ankle, s)),
);
export const arms = [1, -1].map((s) =>
  span(sidePoint(rest.shoulder, s), sidePoint(rest.elbow, s), sidePoint(rest.wrist, s)),
);

export function bend(root: Vector3, target: Vector3, pole: Vector3, a: number, b: number) {
  const ray = target.clone().sub(root);
  const length = ray.length();
  if (length < 1e-6) ray.set(0, 0, -1);
  ray.normalize();
  const d = Math.max(Math.abs(a - b) + 0.0001, Math.min(length, a + b - 0.0001));
  const along = (a * a - b * b + d * d) / (2 * d);
  const height = Math.sqrt(Math.max(0, a * a - along * along));
  const offset = pole.clone().addScaledVector(ray, -ray.dot(pole));
  if (offset.lengthSq() < 1e-8)
    offset.copy(Math.abs(ray.y) < 0.9 ? Y : sidePoint([0, 0, 1], 1)).cross(ray);
  const joint = root
    .clone()
    .addScaledVector(ray, along)
    .addScaledVector(offset.normalize(), height);
  return { joint, slack: length - (a + b) };
}

export function hipOffset(q: Quaternion, slot: number) {
  return travel(legs[slot]!.a.clone().sub(centre), q);
}
