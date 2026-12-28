import { Vector3 } from 'three';
import type { World } from '../../../simulation/worldRuntime';
import { deg, ease, sides, turn, Z, type Foot, type Pose } from './pose';

export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

// Source space is right handed. A positive world bearing turns right,
// a positive pose yaw turns towards the fighter's left.
export function local(face: number, dx: number, dz: number, dy = 0) {
  const c = Math.cos(face),
    s = Math.sin(face);
  return new Vector3(-dx * c - dz * s, -dx * s + dz * c, dy);
}
export function point(world: World, face: number, offset: Vector3) {
  const c = Math.cos(face),
    s = Math.sin(face);
  return {
    x: world.x - c * offset.x - s * offset.y,
    z: world.z - s * offset.x + c * offset.y,
    y: world.ground + offset.z,
  };
}

export function rotated(foot: Foot, spin: number): Foot {
  const at = new Vector3(foot.x, foot.y, 0).applyAxisAngle(Z, spin);
  return { ...foot, x: at.x, y: at.y, yaw: foot.yaw + spin / deg, aim: foot.aim + spin / deg };
}

// Preserve the last weapon's world line when the simulation turns to aim
// on the first attack tick. Rotate the pose around its own root.
export function rebase(p: Pose, spin: number) {
  p.seat.applyAxisAngle(Z, spin);
  p.grip.applyAxisAngle(Z, spin);
  p.sword.premultiply(turn(spin / deg));
  for (const a of [p.hips, p.ribs, p.look]) a.x += spin / deg;
  for (const { slot } of sides) {
    p.feet[slot] = rotated(p.feet[slot], spin);
    p.arms[slot].pole.applyAxisAngle(Z, spin);
  }
}

export class Heading {
  private x = 0;
  private z = 0;
  private ground = 0;
  private face = 0;
  private pivot: { start: number; arc: number; tick: number; duration: number } | undefined;

  advance(world: World, last: Pose | undefined) {
    const { x, z, ground, facing, fighter, tick } = world;
    const dx = x - this.x,
      dz = z - this.z;
    const distance = Math.hypot(dx, dz);
    const fresh = !last || distance > 0.75 || Math.abs(ground - this.ground) > 0.85;
    const diff = wrap(facing - this.face);
    const free =
      !fresh && !world.locked && fighter.action.kind === 'LOCOMOTION' && !fighter.airborne;
    const duration = free ? 12 : fighter.action.kind === 'ATTACK' ? 6 : 8;
    if (
      fresh ||
      (this.pivot &&
        (duration !== this.pivot.duration ||
          Math.abs(wrap(facing - this.pivot.start - this.pivot.arc)) > 1.38))
    )
      this.pivot = undefined;
    if (last && !fresh && Math.abs(diff) > 0.55 && !this.pivot) {
      const [l, r] = last.feet;
      const leftFree = l.clearance > r.clearance || (!r.clearance && l.y > r.y);
      const arc = Math.PI - Math.abs(diff) < 0.005 ? (leftFree ? -Math.PI : Math.PI) : diff;
      this.pivot = { start: this.face, arc, tick, duration };
    }
    let brake = 0;
    let face = facing,
      bias = 0;
    if (this.pivot) {
      const { tick: start, arc, start: at } = this.pivot;
      const f = (tick - start + 1) / duration;
      if (free && Math.abs(arc) > 2.3) {
        const elapsed = tick - start;
        brake = Math.sign(arc) * ease(-1, 3, elapsed) * (1 - ease(4, 9, elapsed));
      }
      const delta = wrap(facing - at - arc);
      face = at + arc * ease(0, 1, f) + delta * ease(0, 0.96, f);
      bias = (Math.sin(Math.PI * f) * arc) / Math.PI;
      if (f >= 1) this.pivot = undefined;
    }
    const spin = fresh ? 0 : wrap(face - this.face);
    const step = fresh ? new Vector3() : local(face, dx, dz, ground - this.ground);
    const direction = new Vector3(step.x, step.y, 0);
    if (direction.lengthSq() < 1e-8) direction.set(0, -1, 0);
    else direction.normalize();
    this.face = face;
    this.x = x;
    this.z = z;
    this.ground = ground;
    return { face, spin, distance: fresh ? 0 : distance, direction, step, bias, brake, fresh };
  }
}
export type HeadingFrame = ReturnType<Heading['advance']>;
