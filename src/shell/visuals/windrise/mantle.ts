import { Quaternion, Vector3 } from 'three';
import { paint } from './fitData';
import { place, type Frames } from './joints';
import { saturate, turn, Z, type Pose } from './pose';

const stations = Array.from(
  { length: 9 },
  (_, i) => new Vector3(0.016 * i, 0.128 + 0.032 * i, 1.574 - 0.17 * i),
);

export function panels(p: Pose, frames: Frames, q: Quaternion) {
  const rib = frames.get('Rib')!;
  let parent = rib;
  const { x: aft, y: port, z: twist } = p.draft;
  for (let i = 0; i < 9; i++) {
    const f = i / 8,
      pivot = new Vector3(0.035 * f, 0.143 + 0.19 * f, 1.659 - 0.17 * i);
    const leave = Math.min(1, f * 4);
    const opening = saturate((f - 0.2) * 3.1);
    const angle = q
      .clone()
      .multiply(turn(0, Math.min(30, aft * 0.66) * leave, -port * 0.24 * leave));
    const drift = turn(-0.21 * port, aft + 6 * (1 - f), -port).multiply(turn(twist));
    angle.slerp(drift, opening);
    const spread = saturate((f - 0.36) * 3.7) * saturate((aft + port - 63) / 49);
    const scale = new Vector3(1 + 0.106 * spread, 1 - 0.46 * spread, 1);
    parent = place(pivot, pivot.clone().applyMatrix4(parent), angle, scale);
    let panel = parent;
    if (i >= 2 && (p.cutFold > 0 || p.runFold > 0)) {
      const centre = stations[i]!;
      const pos = centre.clone().applyMatrix4(parent);
      // Reuse the reviewed sections in their own seat space. The shoulders
      // hold the first two stations even when the hem is still in flight.
      const total = p.cutFold + p.runFold;
      for (const [shape, weight] of [
        [paint.sprint, p.runFold],
        [paint.low, p.cutFold],
      ] as const) {
        if (weight <= 0) continue;
        const [x, y, z, yaw, pitch, bank, curl, depth] = shape.stream[i - 2]!;
        const offset = p.seat.clone().sub(new Vector3(...shape.seat));
        const amt = shape === paint.sprint ? weight / Math.max(0.00001, 1 - p.cutFold) : weight;
        pos.lerp(offset.add(new Vector3(x, y, z)), amt);
        angle.slerp(turn(yaw, pitch, bank).multiply(turn(curl)), amt);
        scale.lerp(new Vector3(1, depth, 1), amt);
      }
      if (total > 0) panel = place(centre, pos, angle, scale);
    }
    frames.set('Fall' + i, panel);
  }
}

// Relative motion of the upper seam excites a damped wave down the wool.
// The very top stays attached. Limit extension between consecutive stations
// and carry velocity across facing changes in the old world direction.
export class Mantle {
  private readonly state = stations.map(() => ({
    at: new Vector3(),
    velocity: new Vector3(),
    angle: new Quaternion(),
  }));
  private tick = -Infinity;
  private lastYaw = 0;

  advance(frames: Frames, tick: number, yaw: number, step: Vector3, p: Pose) {
    const fresh = tick !== this.tick + 1 || step.length() > 0.68;
    const spin = new Quaternion().setFromAxisAngle(Z, yaw - this.lastYaw);
    let previous: Vector3 | undefined, goal: Vector3 | undefined;
    for (let i = 0; i < stations.length; i++) {
      const f = i / 8,
        lag = f * f;
      const centre = stations[i]!,
        joint = this.state[i]!;
      const desired = frames.get('Fall' + i)!;
      const target = centre.clone().applyMatrix4(desired);
      const q = new Quaternion(),
        scale = new Vector3();
      desired.decompose(new Vector3(), q, scale);
      if (i >= 2) {
        // A leftward cut opens the hanging bias fold in the tailwind. Lift
        // the free end about the crease below the V, retaining its arc and
        // the heavy descent from the fastenings. Never move the collar.
        const sail = saturate((f - 0.245) / 0.295);
        const cut = p.cutFold;
        const billow = sail * cut;
        const unfold = saturate((f - 0.19) / 0.62);
        scale.x *= 1 + unfold * (0.116 + 0.109 * p.runFold + 0.057 * cut);
        if (billow > 0) {
          target.z += billow * (0.228 + 0.181 * f);
          target.y -= billow * (0.183 + 0.055 * f);
          target.x += 0.018 * billow;
          q.premultiply(turn(0, 26 * billow, -7 * billow));
        }
      }
      if (fresh || i < 2) {
        joint.at.copy(target);
        if (i >= 2) frames.set('Fall' + i, place(centre, target, q, scale));
        joint.velocity.set(0, 0, 0);
        joint.angle.copy(q);
      } else {
        const wind = Math.sin(tick * 0.086 - i * 0.72) + 0.48 * Math.sin(tick * 0.141 - i * 0.55);
        const drive = target.clone();
        drive.x += wind * 0.041 * lag;
        drive.y += Math.sin(tick * 0.071 - i * 0.44) * 0.045 * lag;
        drive.z += wind * 0.054 * lag;
        q.multiply(turn(wind * 7 * lag, wind * 4 * lag, wind * 5 * lag));
        const mass = 0.12 + 0.63 * f;
        const from = joint.at.clone().applyQuaternion(spin).sub(step);
        const offset = from.clone().sub(joint.at).multiplyScalar(mass);
        const base = joint.at.add(offset);
        const d = drive.sub(base);
        joint.velocity
          .applyQuaternion(spin)
          .multiplyScalar(0.31 + 0.49 * f)
          .addScaledVector(d, 0.59 - 0.43 * f);
        const next = base.clone().add(joint.velocity);
        const shift = next
          .clone()
          .sub(target)
          .clampLength(0, 0.012 + 0.235 * lag);
        next.copy(target).add(shift);
        if (previous && goal) {
          const span = target.distanceTo(goal);
          const tangent = next
            .clone()
            .sub(previous)
            .clampLength(0.81 * span, 1.085 * span);
          next.copy(previous).add(tangent);
        }
        joint.velocity.subVectors(next, base).clampLength(0, 0.032 + 0.065 * f);
        joint.at.copy(next);
        joint.angle.premultiply(spin).slerp(q, 0.95 - 0.72 * f);
        const turnError = joint.angle.angleTo(q);
        const limit = 0.056 + 0.48 * f;
        if (turnError > limit) joint.angle.slerp(q, 1 - limit / turnError);
        frames.set('Fall' + i, place(centre, joint.at, joint.angle, scale));
      }
      previous = joint.at;
      goal = target;
    }
    this.lastYaw = yaw;
    this.tick = tick;
  }
}
