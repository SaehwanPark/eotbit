import { Bone, Euler, MathUtils, Quaternion, Vector3, type Object3D } from 'three';

export const up = new Vector3(0, 1, 0);
export const side = new Vector3(1, 0, 0);
export const forward = new Vector3(0, 0, 1);
export const sides = [-1, 1] as const;
export type Sign = (typeof sides)[number];
export const limb = (base: string, s: Sign) => base + (s < 0 ? 'R' : 'L');
export const turn = (yaw = 0, pitch = 0, roll = 0) =>
  new Quaternion().setFromEuler(new Euler(pitch, yaw, roll, 'YXZ'));
export const mix = MathUtils.lerp;
export const ramp = MathUtils.smoothstep;
export const vector = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);

type Link = {
  bone: Bone;
  parent: Link | undefined;
  local: Vector3;
  bind: Vector3;
  direction: Quaternion;
};

// GLTFLoader makes names unique across the whole file. The Ibex and
// Warden each have KneeL and KneeR. Bind by the authored name per rig.
function jointName(bone: Bone) {
  const name = bone.userData['name'];
  return typeof name === 'string' ? name : bone.name;
}

// The glTF bones all have the same rest axes (+Y up, +Z forward).
// Targets and poles are expressed in the actor's frame. Only bone-local
// rotations are written back, so model yaw and the terrain never leak in.
export class Joints {
  readonly links = new Map<string, Link>();
  constructor(root: Object3D) {
    root.traverse((bone) => {
      if (!(bone instanceof Bone)) return;
      const name = jointName(bone);
      const parent =
        bone.parent instanceof Bone ? this.links.get(jointName(bone.parent)) : undefined;
      const local = bone.position.clone();
      const bind = parent ? local.clone().add(parent.bind) : local.clone();
      if (this.links.has(name) || bone.quaternion.angleTo(new Quaternion()) > 1e-5)
        throw Error('관절 기준축 ' + name);
      this.links.set(name, { bone, parent, local, bind, direction: new Quaternion() });
    });
  }
  at(name: string) {
    const link = this.links.get(name);
    if (!link) throw Error('없는 관절 ' + name);
    return link;
  }
  rest(name: string) {
    return this.at(name).bind.clone();
  }
  span(a: string, b: string) {
    return this.rest(b).sub(this.at(a).bind);
  }
  private position(link: Link): Vector3 {
    const { parent, bone } = link;
    const p = bone.position.clone();
    return parent ? p.applyQuaternion(parent.direction).add(this.position(parent)) : p;
  }
  point(name: string) {
    return this.position(this.at(name));
  }
  set(name: string, orientation: Quaternion, origin?: Vector3) {
    const { parent, direction, bone, local } = this.at(name);
    direction.copy(orientation);
    bone.position.copy(origin ?? local);
    if (parent) {
      const inverse = parent.direction.clone().invert();
      bone.quaternion.multiplyQuaternions(inverse, orientation);
      if (origin) bone.position.sub(this.position(parent)).applyQuaternion(inverse);
    } else bone.quaternion.copy(orientation);
  }
  follow(name: string, delta = new Quaternion()) {
    const p = this.at(name).parent;
    this.set(name, p ? p.direction.clone().multiply(delta) : delta);
  }
  // Aim a rigid plate from its own rest vector. A pole only determines
  // the hinge plane. It never scales an arm, shin or grip.
  aim(name: string, end: string, to: Vector3, twist = 0) {
    const dir = to.clone().sub(this.point(name)).normalize();
    const rotation = new Quaternion().setFromUnitVectors(this.span(name, end).normalize(), dir);
    if (twist) rotation.premultiply(new Quaternion().setFromAxisAngle(dir, twist));
    this.set(name, rotation);
  }
  hinge(a: string, b: string, c: string, target: Vector3, pole: Vector3, roll = 0) {
    const origin = this.point(a),
      axis = target.clone().sub(origin);
    const first = this.span(a, b).length(),
      second = this.span(b, c).length();
    const d = MathUtils.clamp(
      axis.length(),
      Math.abs(first - second) + 0.001,
      first + second - 0.0001,
    );
    if (axis.lengthSq() < 1e-8) axis.set(0, -1, 0);
    axis.normalize();
    const reach = (d * d + first * first - second * second) / (2 * d);
    const height = Math.sqrt(Math.max(0, first * first - reach * reach));
    const hinge = pole.clone().addScaledVector(axis, -pole.dot(axis));
    if (hinge.lengthSq() < 1e-7) hinge.crossVectors(axis, Math.abs(axis.y) < 0.9 ? up : side);
    const pivot = origin
      .clone()
      .addScaledVector(axis, reach)
      .addScaledVector(hinge.normalize(), height);
    this.aim(a, b, pivot, roll);
    this.aim(b, c, origin.addScaledVector(axis, d));
  }
}
