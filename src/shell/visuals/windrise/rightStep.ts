import { Quaternion, Vector3 } from 'three';
import { bar } from './brace';
import type { HeadingFrame } from './heading';
import { hipOffset, legs } from './joints';
import { ankle, settle } from './legs';
import { blend, ease, mix, rotation, sides, travel, Z, type Foot, type Pose } from './pose';
import { rock, strideTo } from './stance';

const rollAngle = 30;
const receiveHeight = 0.89;
const hipLag = 0.072;
const leadReach = 0.25;
const toeOff = leadReach - 0.14; // Leave room for the knee before the ankle crosses the hip.
const recovery = 11;

// Keep some knee bend at toe-off. Measure the remaining lateral reach
// from the current stance, including the fore/aft separation of the feet.
function room(from: Pose) {
  const hip = hipOffset(rotation(from.hips), 0);
  const boot = ankle(rock(from.feet[0], sides[0], rollAngle));
  const leg = legs[0]!;
  const radius = leg.upper + leg.lower - 0.017;
  const dy = boot.y - from.seat.y - hip.y;
  const dz = boot.z - receiveHeight - hip.z;
  return Math.sqrt(Math.max(0, radius ** 2 - dy ** 2 - dz ** 2)) - (boot.x - hip.x);
}

function moveSeat(p: Pose, x: number, z: number) {
  p.grip.x += x - p.seat.x;
  p.grip.z += z - p.seat.z;
  p.seat.x = x;
  p.seat.z = z;
}

// Rotate the elbow plane instead of interpolating through a short or
// vanishing pole. The two gauntlets still share a single grip in fit().
function arc(a: Vector3, b: Vector3, t: number) {
  const start = a.clone().normalize();
  const swing = new Quaternion().setFromUnitVectors(start, b.clone().normalize());
  return start.applyQuaternion(new Quaternion().slerp(swing, t));
}

function raiseGuard(p: Pose, from: Pose, velocity: Vector3, t: number) {
  const goal = blend(from, from, 0);
  bar(goal, false);
  const u = t / 8;
  const s = ease(0, 1, u);
  const lift = Math.sin(Math.PI * s);
  const upper = blend(from, goal, s, ease(-0.04, 1, u), s);
  upper.seat.addScaledVector(velocity, t * (1 - u) ** 3);
  // Move the grip around the cuirass. The blade takes the short arc
  // between the actual two bearings while the wrists retain their roll.
  upper.grip.y -= 0.065 * lift;
  upper.grip.x -= 0.018 * lift;
  const aim = arc(travel(Z, from.sword), travel(Z, goal.sword), s);
  upper.sword.premultiply(new Quaternion().setFromUnitVectors(travel(Z, upper.sword), aim));
  for (const { slot } of sides) {
    const arm = upper.arms[slot];
    arm.pole = arc(from.arms[slot].pole, goal.arms[slot].pole, s);
    arm.forward -= 0.017 * lift;
    arm.lift += 0.011 * lift;
  }
  upper.feet = p.feet;
  return upper;
}

// Only the opening push from a settled free stance belongs to this plan.
// The normal stride clock and its footfall events keep running underneath.
export class RightStep {
  private distance = 0;
  private leaving = false;
  private readonly seatVelocity = new Vector3();
  private previousBoot: Foot | undefined;
  private pushOff: Foot | undefined;
  private readonly landing: Foot;
  private readonly trailing: Foot;

  static begin(from: Pose, h: HeadingFrame) {
    if (
      h.step.x > -0.05 ||
      Math.abs(h.step.y) > 1e-5 ||
      from.feet.some((f) => f.clearance > 0 || Math.abs(f.pitch) > 1)
    )
      return;
    const step = -h.step.x;
    // Round down to a reachable contact, without looking ahead to the release.
    const span = Math.floor((room(from) + hipLag) / step) * step;
    if (span < 3 * step || span > 0.55) return;
    return new RightStep(from, span, step);
  }

  private constructor(
    private readonly start: Pose,
    private readonly span: number,
    private readonly step: number,
  ) {
    this.landing = {
      ...start.feet[1],
      x: -span - leadReach,
      y: 0.02,
      yaw: -11,
      aim: -14,
      pitch: 0,
    };
    this.trailing = rock(start.feet[0], sides[0], rollAngle);
  }

  private push(p: Pose) {
    const u = this.distance / this.span;
    const lag = hipLag * (1 - Math.exp(-this.distance / 0.205)) + 0.024 * ease(0.78, 1.26, u);
    moveSeat(p, lag, mix(this.start.seat.z, receiveHeight, ease(0, 1, u)));
    const right = strideTo(this.start.feet[1], this.landing, u, 0.042);
    right.x += this.distance;
    p.feet[1] = right;
    const left = rock(this.start.feet[0], sides[0], rollAngle * ease(0, 1, u));
    left.x += this.distance;
    p.feet[0] = left;
  }

  private recover(p: Pose, elapsed: number) {
    const left = { ...this.trailing, x: this.trailing.x + this.distance };
    const target = { ...this.start.feet[0], x: 0.218, y: 0.1, yaw: 16, pitch: 0 };
    const phase = elapsed + 0.82 * Math.sin(Math.PI * Math.min(1, elapsed / 5));
    p.feet[0] = strideTo(left, target, phase / recovery, 0.077);
  }

  private stop(p: Pose, from: Pose, t: number) {
    const load = ease(0, 5, t) * (1 - ease(5, 15, t));
    const dip = ease(0, 2.5, t) * (1 - ease(2.5, 9, t));
    const x = from.seat.x * Math.exp(-0.6 * t) - 0.035 * load;
    // stop() already has a full stride's compression. Use only its settled
    // endpoint. The opening step has already absorbed the drop on contact.
    const rise = mix(from.seat.z, this.start.seat.z, ease(1, 15, t));
    const z = mix(rise, p.seat.z, ease(11, 16, t)) - 0.026 * dip;
    moveSeat(p, mix(x, p.seat.x, ease(9, 16, t)), z);
    p.feet[1] = { ...from.feet[1] };
    this.recover(p, (this.distance - this.span) / this.step + t);
  }

  apply(p: Pose, last: Pose, from: Pose, h: HeadingFrame, state: string, t: number) {
    if (h.fresh || Math.abs(h.spin) > 1e-5 || Math.abs(h.step.z) > 0.01) return;
    const ceiling = last.seat.z + h.distance / 3;
    // A reversal cancels the old landing immediately. Give the new gait
    // both boots now, but keep the same rise limit as a continuing jog.
    if (state === 'jog' && (h.step.x >= 0 || Math.abs(h.step.y) > 1e-5)) this.leaving = true;
    if (this.leaving) {
      if (state !== 'jog' || p.seat.z <= ceiling) return;
      moveSeat(p, p.seat.x, ceiling);
      return { pose: p, carry: true };
    }
    if (state === 'jog') {
      this.distance -= h.step.x;
      if (Math.abs(this.distance - this.span) < 1e-8) this.distance = this.span;
      const extra = this.distance - this.span;
      if (extra > toeOff) {
        // Leave the actual plant in an arc. Join the running rhythm in
        // flight, without rescheduling its next contact or sound.
        const flight = (extra - toeOff) / this.span;
        if (flight >= 1 || !p.feet[1].clearance) return;
        // Keep the regular stride's reachable height, even while the
        // returning foot still travels closer to the body.
        settle(p);
        this.pushOff ??= last.feet[1];
        p.feet[1] = strideTo(this.pushOff, p.feet[1], flight, 0.055);
        const rise = Math.min(p.seat.z, ceiling);
        moveSeat(p, mix(last.seat.x, p.seat.x, ease(0, 0.8, flight)), rise);
        return { pose: p, carry: true };
      }
      this.push(p);
      if (extra > 0) this.recover(p, extra / this.step);
    } else if (state === 'rest') {
      // On an earlier release the lead is still in flight. Leave both
      // the catch and the support boot to the ordinary directional stop.
      if (this.pushOff || from.feet[1].clearance || t > 16) return;
      this.stop(p, from, t);
    } else if (state === 'brace' && t <= 8 && from.feet[0].clearance && !from.feet[1].clearance) {
      // gather() owns the foot exchange. Retain the recovering boot's
      // incoming velocity until it reaches its new mark.
      if (t < 6 && this.previousBoot) {
        const f = from.feet[0];
        const u = t / 6;
        const factor = t * (1 - u) ** 2;
        const down = Math.min(0, f.clearance - this.previousBoot.clearance);
        if (down < 0) {
          // A boot already descending should not start another high arc.
          p.feet[0].clearance =
            f.clearance * (1 - ease(0, 1, u)) + factor * Math.max(down, -f.clearance / 2);
        }
        for (const k of ['x', 'y', 'pitch'] as const)
          p.feet[0][k] += (f[k] - this.previousBoot[k]) * factor;
      }
      return { pose: raiseGuard(p, from, this.seatVelocity, t), carry: false };
    } else return;
    this.seatVelocity.subVectors(p.seat, last.seat);
    this.previousBoot = last.feet[0];
    return { pose: p, carry: false };
  }
}
