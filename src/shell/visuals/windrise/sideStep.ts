import { Quaternion, Vector3 } from 'three';
import { bar } from './brace';
import type { HeadingFrame } from './heading';
import { hipOffset, legs } from './joints';
import { ankle, settle } from './legs';
import {
  blend,
  ease,
  mix,
  rotation,
  sides,
  travel,
  Z,
  type Foot,
  type Pose,
  type Side,
} from './pose';
import { rock, strideTo } from './stance';

const rollAngle = 30;
const receiveHeight = 0.89;
const hipLag = 0.072;
const leadReach = 0.25;
const toeOff = leadReach - 0.14; // Leave room for the knee before the ankle crosses the hip.
const recovery = 11;

// Keep some knee bend at toe-off. Measure the remaining lateral reach
// from the current stance, including the fore/aft separation of the feet.
function room(from: Pose, rear: Side) {
  const hip = hipOffset(rotation(from.hips), rear.slot);
  const boot = ankle(rock(from.feet[rear.slot], rear, rollAngle));
  const leg = legs[rear.slot]!;
  const radius = leg.upper + leg.lower - 0.017;
  const dy = boot.y - from.seat.y - hip.y;
  const dz = boot.z - receiveHeight - hip.z;
  return Math.sqrt(Math.max(0, radius ** 2 - dy ** 2 - dz ** 2)) - rear.sign * (boot.x - hip.x);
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
  bar(goal, false, true);
  const u = t / 8;
  const s = ease(0, 1, u);
  const lift = Math.sin(Math.PI * s);
  const upper = blend(from, goal, s, ease(-0.04, 1, u), s);
  upper.seat.addScaledVector(velocity, t * (1 - u) ** 3);
  // Move the grip around the cuirass. The blade takes the short arc
  // between the actual two bearings while the wrists retain their roll.
  upper.grip.y -= 0.065 * lift;
  upper.grip.x -= 0.018 * lift;
  // Ease the blade more at both ends without retiming the hands or
  // speeding up the midpoint. The correction and its slope vanish there.
  const bearing = s + 2.5 * (u * (1 - u)) ** 2 * (2 * u - 1) ** 3;
  const aim = arc(travel(Z, from.sword), travel(Z, goal.sword), bearing);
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
export class SideStep {
  private distance = 0;
  private leaving = false;
  private readonly seatVelocity = new Vector3();
  private previousBoot: Foot | undefined;
  private pushOff: Foot | undefined;
  private readonly landing: Foot;
  private readonly trailing: Foot;

  static begin(from: Pose, h: HeadingFrame) {
    if (
      Math.abs(h.step.x) < 0.05 ||
      Math.abs(h.step.y) > 1e-5 ||
      from.feet.some((f) => f.clearance > 0 || Math.abs(f.pitch) > 1)
    )
      return;
    const step = Math.abs(h.step.x);
    const lead = h.step.x > 0 ? sides[0] : sides[1];
    const rear = h.step.x > 0 ? sides[1] : sides[0];
    // When stepping onto the forward boot the rear knee has room to
    // roll under the body. Don't buy another step of reach by holding
    // the pelvis back. Keep the existing counterweight on the weapon side.
    const forwardLead = lead.slot === 0 && from.feet[lead.slot].y < from.feet[rear.slot].y;
    const reach = room(from, rear);
    const budget = forwardLead ? reach - Math.max(0, from.seat.x) : reach + hipLag;
    const span = Math.floor(budget / step) * step;
    if (span < 3 * step || span > 0.55) return;
    return new SideStep(from, span, step, lead, rear, forwardLead ? reach : undefined);
  }

  private constructor(
    private readonly start: Pose,
    private readonly span: number,
    private readonly step: number,
    private readonly lead: Side,
    private readonly rear: Side,
    private readonly supportReach: number | undefined,
  ) {
    this.landing = {
      ...start.feet[lead.slot],
      x: lead.sign * (span + leadReach),
      y: 0.02,
      yaw: lead.sign * 11,
      aim: lead.sign * 14,
      pitch: 0,
    };
    this.trailing = rock(start.feet[rear.slot], rear, rollAngle);
  }

  private push(p: Pose) {
    const u = this.distance / this.span;
    const lag = hipLag * (1 - Math.exp(-this.distance / 0.205)) + 0.024 * ease(0.78, 1.26, u);
    const x = this.supportReach === undefined ? this.rear.sign * lag : this.start.seat.x;
    moveSeat(p, x, mix(this.start.seat.z, receiveHeight, ease(0, 1, u)));
    const front = strideTo(this.start.feet[this.lead.slot], this.landing, u, 0.042);
    front.x += this.rear.sign * this.distance;
    p.feet[this.lead.slot] = front;
    const back = rock(this.start.feet[this.rear.slot], this.rear, rollAngle * ease(0, 1, u));
    back.x += this.rear.sign * this.distance;
    p.feet[this.rear.slot] = back;
  }

  private recover(p: Pose, elapsed: number) {
    const back = { ...this.trailing, x: this.trailing.x + this.rear.sign * this.distance };
    const target = {
      ...this.start.feet[this.rear.slot],
      x: this.rear.sign * 0.218,
      y: 0.1,
      yaw: this.rear.sign * 16,
      pitch: 0,
    };
    const phase = elapsed + 0.82 * Math.sin(Math.PI * Math.min(1, elapsed / 5));
    const boot = strideTo(back, target, phase / recovery, 0.077);
    // Once the rear boot is airborne, carry it with the hip before
    // the leg straightens. Never move the planted contact to gain reach.
    if (this.supportReach !== undefined && boot.clearance > 0) {
      boot.x = Math.max(boot.x, p.seat.x + this.trailing.x - this.supportReach);
    }
    p.feet[this.rear.slot] = boot;
  }

  private stop(p: Pose, from: Pose, t: number) {
    const load = ease(0, 5, t) * (1 - ease(5, 15, t));
    const dip = ease(0, 2.5, t) * (1 - ease(2.5, 9, t));
    const x = from.seat.x * Math.exp(-0.6 * t) + this.lead.sign * 0.035 * load;
    // stop() already has a full stride's compression. Use only its settled
    // endpoint. The opening step has already absorbed the drop on contact.
    const rise = mix(from.seat.z, this.start.seat.z, ease(1, 15, t));
    const z = mix(rise, p.seat.z, ease(11, 16, t)) - 0.026 * dip;
    moveSeat(p, mix(x, p.seat.x, ease(9, 16, t)), z);
    p.feet[this.lead.slot] = { ...from.feet[this.lead.slot] };
    this.recover(p, (this.distance - this.span) / this.step + t);
  }

  receiving(from: Pose) {
    return from.feet[this.rear.slot].clearance > 0 && !from.feet[this.lead.slot].clearance;
  }

  apply(p: Pose, last: Pose, from: Pose, h: HeadingFrame, state: string, t: number) {
    if (h.fresh || Math.abs(h.spin) > 1e-5 || Math.abs(h.step.z) > 0.01) return;
    const ceiling = last.seat.z + h.distance / 3;
    // A reversal cancels the old landing immediately. Give the new gait
    // both boots now, but keep the same rise limit as a continuing jog.
    if (state === 'jog' && (h.step.x * this.lead.sign <= 0 || Math.abs(h.step.y) > 1e-5))
      this.leaving = true;
    if (this.leaving) {
      if (state !== 'jog') return;
      // The incoming gait may still lean into the previous direction.
      // Bound local recovery by actual travel so it cannot undo a reversal.
      const limit = h.distance / 3;
      const x = Math.max(last.seat.x - limit, Math.min(last.seat.x + limit, p.seat.x));
      if (p.seat.z <= ceiling && x === p.seat.x) return;
      moveSeat(p, x, Math.min(p.seat.z, ceiling));
      return { pose: p, carry: true };
    }
    if (state === 'jog') {
      this.distance += this.lead.sign * h.step.x;
      if (Math.abs(this.distance - this.span) < 1e-8) this.distance = this.span;
      const extra = this.distance - this.span;
      if (extra > toeOff) {
        // Leave the actual plant in an arc. Join the running rhythm in
        // flight, without rescheduling its next contact or sound.
        const flight = (extra - toeOff) / this.span;
        if (flight >= 1 || !p.feet[this.lead.slot].clearance) return;
        // Keep the regular stride's reachable height, even while the
        // returning foot still travels closer to the body.
        settle(p);
        this.pushOff ??= last.feet[this.lead.slot];
        p.feet[this.lead.slot] = strideTo(this.pushOff, p.feet[this.lead.slot], flight, 0.055);
        const rise = Math.min(p.seat.z, ceiling);
        moveSeat(p, mix(last.seat.x, p.seat.x, ease(0, 0.8, flight)), rise);
        return { pose: p, carry: true };
      }
      this.push(p);
      if (extra > 0) this.recover(p, extra / this.step);
    } else if (state === 'rest') {
      // On an earlier release the lead is still in flight. Leave both
      // the catch and the support boot to the ordinary directional stop.
      if (this.pushOff || from.feet[this.lead.slot].clearance || t > 16) return;
      this.stop(p, from, t);
    } else if (state === 'brace' && t <= 8 && this.receiving(from)) {
      // gather() owns the foot exchange. Retain the recovering boot's
      // incoming velocity until it reaches its new mark.
      if (t < 6 && this.previousBoot) {
        const f = from.feet[this.rear.slot];
        const u = t / 6;
        const factor = t * (1 - u) ** 2;
        const down = Math.min(0, f.clearance - this.previousBoot.clearance);
        if (down < 0) {
          // A boot already descending should not start another high arc.
          p.feet[this.rear.slot].clearance =
            f.clearance * (1 - ease(0, 1, u)) + factor * Math.max(down, -f.clearance / 2);
        }
        for (const k of ['x', 'y', 'pitch'] as const)
          p.feet[this.rear.slot][k] += (f[k] - this.previousBoot[k]) * factor;
      }
      return { pose: raiseGuard(p, from, this.seatVelocity, t), carry: false };
    } else return;
    this.seatVelocity.subVectors(p.seat, last.seat);
    this.previousBoot = last.feet[this.rear.slot];
    return { pose: p, carry: false };
  }
}
