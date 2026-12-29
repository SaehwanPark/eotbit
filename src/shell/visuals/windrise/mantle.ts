import { Quaternion, Vector3 } from 'three';
import { paint } from './fitData';
import { Hem } from './hem';
import { place, type Frames } from './joints';
import { saturate, sides, turn, Z, type Pose } from './pose';

const stations = Array.from(
  { length: 9 },
  (_, i) => new Vector3(0.016 * i, 0.128 + 0.032 * i, 1.574 - 0.17 * i),
);

// Yaw, lift and roll from the first free seam to the torn hem (degrees).
// The wool leaves the shoulder to the rear, fans out over the trailing
// hip and turns down at the tips. Each row hinges on the preceding row.
const backsweep = [
  [52, 67, -15],
  [62, 86, -18],
  [74, 89, -15],
  [83, 91, -16],
  [93, 82, -18],
  [105, 62, -20],
  [115, 46, -26],
] as const;

function sweep(angle: Quaternion, i: number, pose: Pose) {
  const [yaw, lift, roll] = backsweep[i - 2]!;
  const winding = pose.firstTurn;
  // The broad fold turns through the space behind the waist before
  // gravity takes the hem. Ease the roll as the chest opens again.
  const arch = 4 * winding * (1 - winding);
  const target = turn(yaw * winding, lift + 8 * arch).multiply(turn(roll * winding));
  angle.slerp(target, pose.firstFold);
}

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
    if (i >= 2 && p.firstFold > 0) sweep(angle, i, p);
    const spread = saturate((f - 0.3) * 3.25) * saturate((aft + port - 63) / 49);
    const scale = new Vector3(1 + 0.062 * spread, 1 - 0.31 * spread, 1);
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
    if (i >= 5) {
      frames.set('Hem' + i + '.L', panel);
      frames.set('Hem' + i + '.R', panel);
    }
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
  private readonly edges = sides.map((side) => new Hem(side));
  private wind = 0;
  private speed = 0;

  advance(frames: Frames, tick: number, yaw: number, step: Vector3, p: Pose) {
    const fresh = tick !== this.tick + 1 || step.length() > 0.68;
    const spin = new Quaternion().setFromAxisAngle(Z, yaw - this.lastYaw);
    const air = step.x * 6 - Math.sin(yaw - this.lastYaw) * 2.8;
    this.wind = fresh ? 0 : this.wind * 0.76 + 0.24 * Math.max(-1, Math.min(1, air));
    this.speed = fresh ? 0 : this.speed * 0.81 + 0.19 * saturate(Math.hypot(step.x, step.y) / 0.14);
    const seam = stations[1]!.clone().applyMatrix4(frames.get('Fall1')!);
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
        const crest = sail * 4 * cut * (1 - cut);
        const unfold = saturate((f - 0.19) / 0.62);
        // Air enters under the windward edge below the clasp. The shoulder
        // holds the seam as the fold rolls over it, then sinks at the hem.
        const shoulder = Math.sin(Math.PI * saturate((f - 0.14) / 0.85)) * p.runFold;
        const hang = p.runFold * lag * (1.17 - this.speed * 0.17);
        scale.x *= 1 + unfold * 0.022 + 0.061 * shoulder;
        target.x += 0.023 * shoulder - 0.109 * hang;
        target.z += 0.044 * shoulder - 0.349 * hang;
        target.y += 0.032 * shoulder;
        const trail = turn(23 * unfold * this.wind);
        target.sub(seam).applyQuaternion(trail).add(seam);
        q.premultiply(turn(-4 * shoulder, -21 * hang, 13 * hang)).premultiply(trail);
        if (billow > 0) {
          target.z += billow * (0.086 + 0.12 * f) + 0.217 * crest;
          target.y -= billow * (0.071 + 0.032 * f) + 0.074 * crest;
          target.x += 0.018 * billow;
          q.premultiply(turn(0, 11 * billow, -3 * billow));
        }
      }
      if (fresh || i < 2) {
        joint.at.copy(target);
        if (i >= 2) frames.set('Fall' + i, place(centre, target, q, scale));
        joint.velocity.set(0, 0, 0);
        joint.angle.copy(q);
      } else {
        // A gust runs across the wide bias fold first, then rolls the hem.
        // Out-of-phase twist keeps the lee side under the windward edge.
        const pulse = tick * 0.045 - 0.57 * i;
        const wind = Math.sin(pulse) + 0.31 * Math.sin(tick * 0.073 - i * 0.47);
        const roll = Math.sin(pulse - 1.28);
        const drive = target.clone();
        drive.x += wind * 0.011 * lag;
        drive.z += wind * 0.009 * lag;
        q.multiply(turn(roll * 2 * lag, wind * lag, -roll * 1.6 * lag));
        const mass = 0.09 + 0.72 * f;
        const from = joint.at.clone().applyQuaternion(spin).sub(step);
        const offset = from.clone().sub(joint.at).multiplyScalar(mass);
        const base = joint.at.add(offset);
        const d = drive.sub(base);
        joint.velocity
          .applyQuaternion(spin)
          .multiplyScalar(0.34 + 0.41 * f - 0.12 * lag * p.firstFold)
          .addScaledVector(d, 0.58 - 0.46 * f);
        joint.velocity.z -= (9.81 / (60 * 60)) * lag;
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
    for (const edge of this.edges) edge.advance(frames, step, spin, this.wind, this.speed, fresh);
    this.lastYaw = yaw;
    this.tick = tick;
  }
}
