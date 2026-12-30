import {
  MathUtils,
  Matrix4,
  Ray,
  Raycaster,
  Sphere,
  Vector3,
  type CubicBezierCurve3,
  type Line3,
  type Object3D,
  type SkinnedMesh,
} from 'three';
import { hazards } from '../../../domain/combat/constants';
import type { Beam } from '../../../simulation/beamRegistry';
import { rest } from '../windrise/fitData';

const rib = new Vector3(-rest.chest[0], rest.chest[2], rest.chest[1]);
// Centre of the struck breastplate, 72 mm above its lower hinge.
rib.y += 0.072;
const up = new Vector3(0, 1, 0);
export const shieldArc = 1.39;
export const shieldRadius = 0.829;
export const gatherTicks = 5;

type Wearing = {
  chest: Object3D;
  blade: Object3D;
  beam: Object3D;
  meshes: ReadonlyMap<string, SkinnedMesh>;
};
type Incidence = { x: number; y: number; z: number };

// Every rigid plate is stored once in its own bone coordinates. The
// overlapping lames follow the waist and spine, not the chest pivot.
type Plate = { joint: Object3D; facets: Vector3[] };
const anchors = new Set(['Rib', 'Spine', 'Waist', 'Clavicle.L', 'Clavicle.R']);
const materials = new Set([
  'Wind.Blued',
  'Wind.Worn',
  'Wind.Oxide',
  'Wind.Hide',
  'Wind.Inlay',
  'Wind.Binding',
]);
function cuirass(meshes: Wearing['meshes']) {
  const plates = new Map<Object3D, Plate>();
  for (const [name, m] of meshes) {
    if (!materials.has(name)) continue;
    const g = m.geometry,
      { index } = g;
    const p = g.getAttribute('position'),
      joint = g.getAttribute('skinIndex'),
      weight = g.getAttribute('skinWeight');
    for (const [j, bone] of m.skeleton.bones.entries()) {
      if (!anchors.has(bone.userData['windJoint'])) continue;
      const map = m.skeleton.boneInverses[j]!.clone().multiply(m.bindMatrix);
      const points = new Map<number, Vector3>();
      for (let i = 0; i < p.count; i++) {
        if (joint.getX(i) !== j || weight.getX(i) < 0.999) continue;
        points.set(i, new Vector3().fromBufferAttribute(p, i).applyMatrix4(map));
      }
      if (!points.size) continue;
      const plate = plates.get(bone) ?? { joint: bone, facets: [] as Vector3[] };
      plates.set(bone, plate);
      for (let i = 0; i < (index?.count ?? p.count); i += 3) {
        const a = points.get(index ? index.getX(i) : i),
          b = points.get(index ? index.getX(i + 1) : i + 1),
          c = points.get(index ? index.getX(i + 2) : i + 2);
        if (a && b && c) plate.facets.push(a, b, c);
      }
    }
  }
  return Array.from(plates.values());
}

export class Receiver {
  readonly centre = new Vector3();
  readonly apex = new Vector3();
  readonly outward = new Vector3();
  readonly right = new Vector3();
  readonly base = new Vector3();
  readonly tip = new Vector3();
  readonly metal = new Vector3();
  private readonly plates: Plate[];
  onPlate: string | null = null;
  private readonly ray = new Ray();
  private readonly inverse = new Matrix4();
  private readonly sample = new Vector3();
  private readonly toward = new Vector3();

  constructor(private readonly actor: Wearing) {
    this.plates = cuirass(actor.meshes);
  }

  update(face: number) {
    const { chest, blade, beam } = this.actor;
    this.centre.copy(rib).applyMatrix4(chest.matrixWorld);
    this.outward.set(Math.sin(face), 0, -Math.cos(face));
    this.right.crossVectors(this.outward, up);
    this.base.set(0, rest.mouth, 0).applyMatrix4(blade.matrixWorld);
    this.tip.set(0, rest.mouth + rest.length * beam.scale.y, 0).applyMatrix4(blade.matrixWorld);
    this.metal.lerpVectors(this.base, this.tip, 0.086);
    this.apex.copy(this.metal).addScaledVector(this.outward, 0.141).addScaledVector(up, -0.31);
  }

  shield(out: Vector3, normal: Incidence) {
    // The guard conducts sustained loads through the blade's forte.
    // Grazing incidence can only move the pole within the width of the
    // contact flare. Free projectiles still land anywhere on the cap.
    const u = 0.055 * this.right.dot(normal);
    const v = 0.31 + 0.064 * normal.y;
    return this.at(out, u, v);
  }

  projectile(out: Vector3, at: Vector3) {
    const d = this.sample.subVectors(at, this.apex);
    const u = d.dot(this.right),
      v = d.y;
    const scale = Math.min(1, (shieldRadius * 0.956) / Math.max(0.001, Math.hypot(u, v)));
    return this.at(out, u * scale, v * scale);
  }

  // Keep the reflection in the struck patch as the hands yield. Only
  // the detached sparks remain at the world position of the impact.
  imprint(point: Vector3) {
    const offset = this.sample.subVectors(point, this.apex);
    const u = offset.dot(this.right),
      v = offset.y;
    return (out: Vector3) => this.at(out, u, v);
  }

  // Shared by the caustic on the curved glass and the glint on the edge.
  bladeReflection(out: Vector3, age: number) {
    const arrived = MathUtils.smoothstep(age, 1, gatherTicks - 1);
    return out.lerpVectors(this.metal, this.tip, 0.18 * (1 - arrived));
  }

  // The lens is a spherical cap, not a plane through the hilt. The
  // first hit must be on its front, inside the rim and on finite steel.
  slash(out: Vector3, edge: Line3) {
    const sphere = new Sphere(
      this.apex.clone().addScaledVector(this.outward, -shieldArc),
      shieldArc,
    );
    this.ray.origin.copy(edge.start);
    const length = edge.delta(this.ray.direction).length();
    if (
      length > 0 &&
      this.ray.direction.normalize().dot(this.outward) < 0 &&
      this.ray.intersectSphere(sphere, this.sample) &&
      this.sample.distanceToSquared(edge.start) <= length * length &&
      this.toward.subVectors(this.sample, sphere.center).dot(this.outward) >=
        Math.sqrt(shieldArc * shieldArc - shieldRadius * shieldRadius)
    ) {
      return out.copy(this.sample);
    }
    // The gameplay arc also covers glancing blows just beyond the point.
    // Place their ripple under the nearest part of the edge, on the cap.
    edge.closestPointToPoint(this.apex, true, this.toward);
    return this.projectile(out, this.toward);
  }

  // Probe both bends from the forehead towards the tips. A chord
  // between the ends would cut straight through the neck. Only keep a
  // crossing on the visible cap, never on the far side of its sphere.
  horn(axes: readonly CubicBezierCurve3[]) {
    const sphere = new Sphere(
      this.apex.clone().addScaledVector(this.outward, -shieldArc),
      shieldArc,
    );
    const rim = Math.sqrt(shieldArc * shieldArc - shieldRadius * shieldRadius);
    const inside = (axis: CubicBezierCurve3, t: number) =>
      sphere.containsPoint(axis.getPoint(t, this.sample));
    const divisions = 16;
    for (let i = 0; i < divisions; i++) {
      for (const axis of axes) {
        let low = i / divisions;
        let high = (i + 1) / divisions;
        const start = inside(axis, low);
        if (inside(axis, high) === start) continue;
        for (let k = 0; k < 10; k++) {
          const mid = (low + high) / 2;
          if (inside(axis, mid) === start) low = mid;
          else high = mid;
        }
        axis.getPoint((low + high) / 2, this.sample);
        if (this.sample.sub(sphere.center).dot(this.outward) < rim) continue;
        const u = this.sample.dot(this.right);
        const v = this.sample.y;
        // The reflection belongs to the same patch of moving guard
        // after knockback. Detached chips stay at the original contact.
        return (out: Vector3) => this.at(out, u, v);
      }
    }
    return undefined;
  }

  private at(out: Vector3, u: number, v: number) {
    const sag = shieldArc - Math.sqrt(shieldArc * shieldArc - u * u - v * v);
    return out
      .copy(this.apex)
      .addScaledVector(this.right, u)
      .addScaledVector(up, v)
      .addScaledVector(this.outward, -sag);
  }

  // A rear shot meets the moving outer weave before the breastplate.
  // The flight has already ended in the simulation. Only the first
  // visible fragment and its reflection belong here, never a second hit.
  impact(out: Vector3, normal: Vector3, at: Vector3) {
    const cloak = this.actor.meshes.get('Wind.Worsted');
    if (cloak && normal.dot(this.outward) < 0) {
      const ray = new Raycaster(
        at.clone().addScaledVector(normal, 1.18),
        normal.clone().negate(),
        0,
        1.18,
      );
      cloak.computeBoundingSphere();
      this.onPlate = null;
      const first = ray.intersectObject(cloak, false)[0];
      if (first) return out.copy(first.point);
    }
    return this.body(out, normal, at);
  }

  // Bind once at contact. Recasting each frame can jump from the waist
  // to a neighbouring lame when the torso turns away from the shot.
  reflection(at: Vector3) {
    const joint =
      this.plates.find(({ joint }) => joint.userData['windJoint'] === this.onPlate)?.joint ??
      this.actor.chest;
    const fixed = at.clone().applyMatrix4(this.inverse.copy(joint.matrixWorld).invert());
    return (out: Vector3) => out.copy(fixed).applyMatrix4(joint.matrixWorld);
  }

  body(out: Vector3, normal: Incidence, target = this.centre): Vector3 {
    const n = this.toward.copy(normal);
    if (n.lengthSq() < 0.00001) n.copy(this.outward);
    n.normalize();
    let nearest = 0.75;
    this.onPlate = null;
    for (const { facets: p, joint } of this.plates) {
      const { origin, direction } = this.ray;
      this.inverse.copy(joint.matrixWorld).invert();
      origin.copy(target).addScaledVector(n, 0.75).applyMatrix4(this.inverse);
      direction.copy(n).negate().transformDirection(this.inverse);
      for (let i = 0; i < p.length; i += 3) {
        if (!this.ray.intersectTriangle(p[i]!, p[i + 1]!, p[i + 2]!, false, this.sample)) continue;
        const distance = this.sample.distanceTo(origin);
        if (distance >= nearest) continue;
        nearest = distance;
        this.onPlate = joint.userData['windJoint'];
        out.copy(this.sample).applyMatrix4(joint.matrixWorld);
      }
    }
    if (this.onPlate) return out;
    if (target !== this.centre) return this.body(out, normal);
    // Through a gusset the fitted gambeson still stops the core.
    this.inverse.copy(this.actor.chest.matrixWorld).invert();
    n.transformDirection(this.inverse);
    const length = Math.hypot(n.x / 0.173, n.y / 0.198, n.z / 0.126);
    return out
      .copy(rib)
      .addScaledVector(n, 1 / length)
      .applyMatrix4(this.actor.chest.matrixWorld);
  }
}

// No cached global 'is blocking' flag. Each live cast owns a terminal
// plane, including silent damage ticks and a same-tick loss of guard.
export class Cast {
  readonly start = new Vector3();
  readonly end = new Vector3();
  readonly sourceSide = new Vector3();
  readonly normal = new Vector3();
  readonly axis = new Vector3();
  readonly shift = new Vector3();
  span = 0;
  warning = false;
  touching = false;
  guard = false;
  dark = false;

  aim(beam: Beam, tick: number, height: number, receiver: Receiver) {
    this.warning = tick < beam.firesAt;
    this.touching = beam.active && !this.warning && beam.contact !== null;
    this.guard = this.touching && beam.blocked;
    this.dark = beam.color === 'black';
    this.start.set(beam.x, height, beam.z);
    this.end.set(beam.endX, beam.endGround + hazards.playerHeight, beam.endZ);
    this.axis.subVectors(this.end, this.start).normalize();
    this.sourceSide.copy(this.axis).negate();
    this.normal.copy(this.sourceSide);
    if (this.touching) {
      const entry = beam.entryNormal;
      this.normal.copy(entry).normalize();
      const incidence = this.normal.dot(this.sourceSide);
      if (incidence < 0.146)
        this.normal.addScaledVector(this.sourceSide, 0.146 - incidence).normalize();
      if (this.guard) receiver.shield(this.end, this.normal);
      else receiver.body(this.end, this.normal);
    }
    this.span = Math.max(0, this.shift.subVectors(this.end, this.start).dot(this.axis));
    this.shift.addScaledVector(this.axis, -this.span);
    return beam.active && this.span > 0.0001;
  }
}
