import { ForwardTransfer } from './forward';
import { Retreat } from './retreat';
import { Vector3 } from 'three';
import type { World } from '../../../simulation/worldRuntime';
import { bar } from './brace';
import { local, rotated, type HeadingFrame } from './heading';
import { lowCarry } from './carry';
import { blend, ease, foot, mix, sides, turn, type Pose, type Foot } from './pose';
import { gather, rock, Stance, strideTo, supportOf } from './stance';
import { pacePose, Rhythm, type Pace } from './stride';
import { SideTransfer } from './sideTransfer';

const entryTicks = 6;
const brakeTicks = 14;

function idle(tick: number, locked: boolean) {
  const p = lowCarry();
  const t = tick * 0.029;
  const air = Math.sin(t) + 0.19 * Math.sin(2 * t - 0.8);
  const drift = Math.sin(t * 0.53);
  p.seat.z += 0.004 * air;
  p.seat.x += 0.014 * drift;
  p.hips.z += 0.98 * drift;
  p.ribs.x += 1.75 * drift;
  p.ribs.y -= 0.93 * air;
  p.grip.z += 0.008 * air;
  p.grip.x += 0.008 * drift;
  p.look.x += 1.26 * Math.sin(t * 0.43 + 0.42);
  p.sword.premultiply(turn(0.44 * drift, -1.2 * Math.sin(t - 0.45), 0.97 * air));
  if (locked) {
    // Settle into the legs and point a little farther down the lane.
    p.seat.z -= 0.032;
    p.ribs.y += 2;
    p.grip.y -= 0.023;
    p.grip.z -= 0.032;
    p.sword.premultiply(turn(5, -2));
  }
  return p;
}

export function gait(world: World, h: HeadingFrame): Pace | undefined {
  if (h.distance <= 0.0005 || world.fighter.airborne) return;
  if (world.fighter.action.kind === 'GUARD') return 'guard';
  if (world.fighter.action.kind === 'LOCOMOTION') return world.fighter.sprinting ? 'sprint' : 'jog';
  return undefined;
}

// Braking can start in mid-stride. The leading foot in the last travel
// direction must receive the load, even when the gaze has not turned.
function brakeStep(from: Pose, dir: Vector3) {
  const [l, r] = from.feet;
  const lead = (l.x - r.x) * dir.x + (l.y - r.y) * dir.y > 0 ? sides[0] : sides[1];
  return { lead, dir, catchAt: from.feet[lead.slot].clearance ? 5 : 1 };
}

// Left heel down, right boot still recovering. Carry the last world-space
// slope into a four-tick compression, then unload as the other boot lands.
function catchJog(start: Vector3, velocity: Vector3, seat: Vector3, t: number) {
  if (t >= 16) return;
  const u = Math.min(1, t / 4);
  const load = ease(0, 1, u);
  const carry = t * (1 - u) ** 2;
  const recover = ease(4, 16, t);
  const drop = Math.max(0, Math.min(0.064, start.z - 0.91));
  const down = Math.max(-0.75 * drop, Math.min(0, velocity.z));
  const advance = Math.max(-0.09, Math.min(0, velocity.y));
  // With travel = speed * duration / 3 the forward speed decays quadratically.
  seat.y = mix(start.y + advance * (4 / 3) * (1 - (1 - u) ** 3), seat.y, recover);
  seat.z = mix(start.z - drop * load + down * carry, seat.z, recover);
  seat.x = mix(
    start.x + 0.06 * load + Math.min(0.03, Math.max(0, velocity.x)) * carry,
    seat.x,
    recover,
  );
}

function rearMark(sign: number, dir: Vector3) {
  return foot([sign * 0.218, -0.156 * dir.y + Math.abs(dir.x) * 0.1, 0, 16 * sign, 0, 18 * sign]);
}

function stop(
  from: Pose,
  p: Pose,
  t: number,
  step: ReturnType<typeof brakeStep>,
  carriedSeat: Vector3,
  brakeSpeed: number | undefined,
  jogVelocity: Vector3 | undefined,
) {
  const { lead, dir, catchAt } = step;
  const back = sides[1 - lead.slot]!;
  const front = from.feet[lead.slot];
  const rear = from.feet[back.slot];
  const across = Math.abs(dir.x);
  const plant = foot([
    lead.sign * (0.202 + across * 0.148),
    0.259 * dir.y - across * 0.085,
    0,
    9 * lead.sign,
    6 * dir.y,
    14 * lead.sign,
  ]);
  const gather = rearMark(back.sign, dir);
  const held = front.clearance ? strideTo(front, plant, t / catchAt, 0) : front;
  p.feet[lead.slot] = rock(held, lead, held.pitch * (1 - ease(catchAt, catchAt + 4, t)));
  const start = rear.clearance ? 0 : catchAt;
  const lift = brakeSpeed === undefined ? 0.074 : Math.max(0, 0.074 - rear.clearance * 0.5);
  p.feet[back.slot] = strideTo(rear, gather, (t - start) / (brakeTicks - start), lift);

  const transfer = (peak: number) => ease(0, peak, t) * (1 - ease(peak, peak + 13, t));
  const knee = jogVelocity ? ease(0, 4, t) * (1 - ease(4, 16, t)) : transfer(catchAt + 2);
  const chest = transfer(catchAt + 4);
  const weapon = transfer(catchAt + 6);
  if (jogVelocity) catchJog(from.seat, jogVelocity, p.seat, t);
  else {
    p.seat.x += (lead.sign * 0.067 + 0.047 * dir.x) * knee;
    p.seat.y += 0.082 * dir.y * knee;
    if (brakeSpeed !== undefined && catchAt === 1) {
      // Absorb the remaining descent once, then return from the loaded pose.
      const drop = Math.max(0, Math.min(0.064, from.seat.z - 0.914));
      const velocity = Math.max(-drop, Math.min(0, brakeSpeed));
      const u = Math.min(1, t / 4);
      const low = from.seat.z - drop * ease(0, 1, u) + velocity * t * (1 - u) ** 2;
      p.seat.z = mix(low, p.seat.z, ease(4, 16, t));
    } else p.seat.z -= 0.104 * knee;
  }
  p.hips.z += 5 * lead.sign * knee;
  p.ribs.y -= 7 * dir.y * chest;
  p.ribs.z += 6 * dir.x * chest;
  p.ribs.x += 3 * lead.sign * chest;
  // Delay the offset from the pelvis. Delaying the whole grip in space
  // would straighten the far arm as the hips rebound sideways.
  p.grip.sub(carriedSeat).add(p.seat);
  p.grip.x += 0.021 * dir.x * chest;
  p.grip.y += (0.017 * dir.y - 0.013) * weapon;
  p.grip.z += 0.02 * (knee - weapon);
  p.arms[1].forward += 0.014 * weapon;
  p.arms[0].pole.x -= 0.26 * weapon;
  p.sword.premultiply(turn((6 + 3 * dir.x) * weapon, 3 * weapon, 1.5 * weapon));
}

// A staggered guard already has a boot in the path of travel. Let the
// root cross that mark before recovering the knee into the running cycle.
export function lockedPush(from: Pose, entry: HeadingFrame) {
  if (entry.bias || Math.abs(entry.direction.x) < 0.9) return;
  const side = sides[entry.direction.x > 0 ? 0 : 1];
  const other = side.slot === 0 ? 1 : 0;
  const start = from.feet[side.slot];
  const span = side.sign * start.x;
  let free = from.feet[other];
  if (start.clearance || span < entry.distance || span <= side.sign * free.x) return;
  let d = 0;
  let release: Foot | undefined;
  const swing = 0.57;
  return (p: Pose, last: Pose, h: HeadingFrame) => {
    d += h.distance;
    const boot = last.feet[side.slot];
    if (
      h.bias ||
      h.direction.x * side.sign < 0.9 ||
      d >= span + swing ||
      (!release && boot.clearance)
    )
      return;
    const load = ease(span * 0.32, span * 0.76, d) * (1 - ease(span * 0.6, span + swing, d));
    p.seat.z -= 0.017 * load;
    p.grip.z -= 0.017 * load;
    // Delay closing the opposite track until the supporting heel rises.
    free = rotated(free, h.spin);
    p.feet[other] = strideTo(free, p.feet[other], d / (span + swing), 0.061);
    p.feet[other].x -= side.sign * 0.062 * ease(0, span, d) * (1 - ease(span, span + swing, d));
    if (d <= span) {
      p.feet[side.slot] = { ...boot, pitch: mix(boot.pitch, 21, ease(0.25, 1, d / span)) };
    } else {
      // Keep part of the world-space lag as the toe leaves its mark.
      if (!release) {
        release = rotated(boot, h.spin);
        release.x -= h.step.x * 0.55;
        release.y -= h.step.y * 0.55;
      } else release = rotated(release, h.spin);
      p.feet[side.slot] = strideTo(release, p.feet[side.slot], (d - span) / swing, 0.045);
    }
    return d < span + 0.22;
  };
}

// A locked forward jog starts on the left track. Roll that boot under
// the advancing hip, then join the swing without landing a second time.
export function shotPush() {
  let distance = 0;
  let free: Foot | undefined;
  return (p: Pose, last: Pose, h: HeadingFrame) => {
    if (h.bias || h.direction.y > -0.98 || Math.abs(h.spin) > 0.08) return false;
    distance += h.distance;
    const load = ease(0, 0.24, distance) * (1 - ease(0.24, 0.67, distance));
    p.seat.x += 0.028 * load;
    p.seat.z -= 0.019 * load;
    const boot = last.feet[0];
    if (!free && distance <= 0.51 && !boot.clearance) {
      // Stance.carry pins the rolling contact in world space.
      p.feet[0].clearance = 0;
      p.feet[0].pitch = 54 * ease(0, 0.56, distance);
    } else {
      free = rotated(free ?? boot, h.spin);
      const u = (distance - 0.51) / 0.32;
      if (u >= 1 || u <= 0) return false;
      p.feet[0] = strideTo(free, p.feet[0], u, 0.018);
    }
    return true;
  };
}

export class Locomotion {
  forward: ForwardTransfer | undefined;
  private recoverCut = false;
  private jogOrigin: Vector3 | undefined;
  private jogVelocity: Vector3 | undefined;
  private readonly rhythm = new Rhythm();
  private readonly contact = new Stance();
  private readonly retreat = new Retreat();
  private readonly side = new SideTransfer();
  private readonly travel = new Vector3(0, -1, 0);
  private readonly balance = new Vector3();

  reset() {
    this.recoverCut = false;
    this.jogOrigin = this.jogVelocity = undefined;
    this.rhythm.advance(undefined, 0);
    this.contact.reset();
    this.retreat.reset();
    this.side.reset();
  }

  // The cast holds the previous foot marks. Out of a sprint the leading
  // boot can still be airborne, so finish the braking step under the cast.
  brakeShot(from: Pose, p: Pose, t: number) {
    stop(from, p, t, brakeStep(from, this.travel), p.seat.clone(), undefined, undefined);
  }

  // A ranged release can end on the descending half of the rear step.
  // Complete that arc instead of asking the idle gather for another lift.
  finishShot(from: Pose, elapsed: number) {
    const remaining = brakeTicks - elapsed;
    const [rear, front] = from.feet;
    if (
      remaining <= 0 ||
      remaining >= entryTicks ||
      this.travel.y > -0.9 ||
      front.clearance ||
      !rear.clearance ||
      rear.y <= front.y
    )
      return;
    const mark = rearMark(sides[0].sign, this.travel);
    return (p: Pose, t: number) => {
      p.feet[0] = strideTo(rear, mark, t / remaining, 0);
      return t < entryTicks;
    };
  }

  pose(
    world: World,
    h: HeadingFrame,
    pace: Pace | undefined,
    from: Pose,
    time: number,
    stamp: boolean,
    braking: boolean,
    plant: boolean,
    compact: boolean,
    last: Pose | undefined,
  ) {
    const { fighter, tick } = world;
    const bracing = fighter.action.kind === 'GUARD';
    this.rhythm.advance(pace, h.distance, stamp && !h.brake);
    if (pace) {
      // The new footfall follows input immediately. Carry the lean through
      // a reversal instead of snapping both shoulders across the spine.
      this.travel.copy(h.direction);
      this.balance.lerp(this.travel, time === 0 ? 1 : 0.32);
    }
    // Keep the ordinary entry and the short opening step intact.
    if (!pace) this.side.reset();
    const lateral =
      pace === 'jog' &&
      !world.locked &&
      !h.bias &&
      last &&
      time >= entryTicks &&
      Math.abs(h.direction.y) < 1e-5
        ? Math.sign(h.direction.x)
        : 0;
    const target = pace
      ? pacePose(pace, this.rhythm.phase, this.travel, this.balance, lateral)
      : idle(tick, !!world.locked);
    if (bracing) bar(target, !!pace, compact);
    const pivot = Math.abs(h.bias);
    if (pivot > 0) {
      target.seat.z -= 0.105 * pivot;
      target.hips.x -= 21 * h.bias;
      target.ribs.x += 11 * h.bias;
      target.look.x -= 26 * h.bias;
      target.grip.z -= 0.093 * pivot;
      target.sword.premultiply(turn(16 * h.bias));
      if (h.brake && pace) {
        const s = h.brake > 0 ? -1 : 1;
        const shoe = target.feet[h.brake > 0 ? 1 : 0];
        const catchFoot = Math.abs(h.brake);
        shoe.x = mix(shoe.x, s * 0.211, catchFoot);
        shoe.y = mix(shoe.y, -0.062, catchFoot);
        shoe.clearance *= 1 - catchFoot;
        shoe.pitch = mix(shoe.pitch, 12, catchFoot);
        shoe.yaw = mix(shoe.yaw, 24 * s, catchFoot);
        shoe.aim = mix(shoe.aim, 22 * s, catchFoot);
      }
    }
    const t = time + 1;
    // Let the point settle after the knees even when the feet stop immediately.
    const stopping = braking && !pace && !bracing ? brakeStep(from, this.travel) : undefined;
    if (time === 0) {
      // Decide once on entry. Turning during the stride must not snap the blade back.
      this.recoverCut =
        pace === 'jog' && from.firstTurn === 1 && from.grip.x > 0 && h.direction.y < -0.7;
      this.jogVelocity =
        stopping &&
        stopping.lead.slot === 0 &&
        stopping.catchAt === 1 &&
        from.feet[1].clearance > 0 &&
        last &&
        !world.locked &&
        !h.spin &&
        !h.bias &&
        this.jogOrigin
          ? from.seat.clone().sub(this.jogOrigin)
          : undefined;
    }
    // Express the previous seat in the moving root's new frame before IK.
    this.jogOrigin =
      pace === 'jog' &&
      time >= entryTicks &&
      last &&
      !world.locked &&
      !h.spin &&
      !h.bias &&
      h.direction.y < 0 &&
      Math.abs(h.direction.x) < 1e-5
        ? last.seat.clone().sub(h.step)
        : undefined;
    const catchAt = stopping?.catchAt ?? 0;
    const launching = pace === 'sprint';
    const duration = bracing ? 8 : pace ? 9 : 16;
    const body = ease(-0.3, duration * 0.78, t);
    // The feet take the normal first step. Fold the hilt around the belt,
    // let the chest unwind, then settle the trailing point into low carry.
    const recovering = this.recoverCut && pace === 'jog' && t < 17;
    const torso = recovering ? ease(0.5, 14, t) : ease(0, duration * 0.91, t),
      arms = stopping ? ease(catchAt, catchAt + 18, t) : ease(0.2, launching ? 12 : duration, t);
    const p = blend(
      from,
      target,
      body,
      torso,
      recovering ? ease(0, 13, t) : arms,
      stopping ? ease(catchAt + 2, catchAt + 23, t) : ease(0.55, launching ? 14 : duration, t),
      body,
    );
    // Let the point climb before crossing the chest. A direct horizontal
    // transfer from low guard would fold the sword hand back on itself.
    const cross = new Vector3(0, 0, 1).applyQuaternion(from.sword).x;
    const entering = bracing && cross < 0;
    const leaving = !bracing && cross > 0.57 && from.grip.x < 0;
    if (recovering) {
      const trail = ease(1, 17, t);
      p.grip.y -= 0.044 * Math.sin(Math.PI * ease(0, 13, t));
      p.sword.copy(from.sword).slerp(target.sword, trail);
      p.sword.premultiply(turn(0, -12 * Math.sin(Math.PI * trail)));
    } else if (entering || leaving) {
      const arc = Math.sin(Math.PI * arms);
      p.grip.y -= (entering ? 0.103 : 0.093) * arc;
      p.sword.premultiply(turn(0, -39 * arc));
      p.arms[1].pole.lerp(new Vector3(-0.92, -0.42, 0.35), arc * 0.93);
    } else if (!pace && from.firstTurn > 0 && from.grip.x > 0) {
      // Carry the pommel around the buckle on the way back from the left.
      p.grip.y -= 0.044 * Math.sin(Math.PI * arms);
    }
    if (pace) {
      // The legs enter the first support phase faster than the carried load.
      for (const { slot } of sides) {
        const boot = target.feet[slot];
        const start = from.feet[slot];
        const k = ease(0, entryTicks, t);
        p.feet[slot] = {
          ...boot,
          x: mix(start.x, boot.x, k),
          y: mix(start.y, boot.y, k),
          clearance: mix(start.clearance, boot.clearance, k),
          pitch: mix(start.pitch, boot.pitch, k),
          yaw: mix(start.yaw, boot.yaw, k),
          aim: mix(start.aim, boot.aim, k),
        };
      }
      this.side.apply(p, last, lateral, h.distance, time === entryTicks);
      if (
        this.forward &&
        (!last || world.locked || !this.forward.apply(p, last, h, pace, this.rhythm.phase, time))
      )
        this.forward = undefined;
    }
    this.retreat.apply(p, last, h, pace, !world.locked, lateral, time, this.rhythm.phase);
    if (pace) return p;
    if (plant) {
      // Receive the charge over the lower boot. Do not exchange the feet
      // under a raised blade just to match the static right-foot lead.
      const slot = supportOf(from);
      const lead = sides[slot]!;
      const rear = sides[1 - slot]!;
      const boot = from.feet[lead.slot];
      const back = boot.y <= 0;
      const land = ease(0, 3, t);
      const load = land * (1 - ease(6, 15, t));
      const front = rock(boot, lead, boot.pitch * (1 - land));
      front.clearance *= 1 - land;
      p.feet[slot] = front;
      p.feet[rear.slot] = strideTo(
        from.feet[rear.slot],
        foot([
          rear.sign * 0.271,
          back ? 0.27 : -0.27,
          0,
          (back ? 23 : 10) * rear.sign,
          0,
          24 * rear.sign,
        ]),
        t / 7,
        0.04,
      );
      p.seat.x += lead.sign * 0.09 * load;
      p.seat.y += Math.max(-0.094, Math.min(0.055, front.y * 0.26)) * load;
      p.seat.z -= 0.068 * load;
      p.hips.z -= lead.sign * 5 * load;
      p.grip.z -= 0.06 * load;
    } else if (stopping) {
      stop(
        from,
        p,
        t,
        stopping,
        from.seat.clone().lerp(target.seat, arms),
        this.retreat.brakeSpeed,
        this.jogVelocity,
      );
    } else {
      p.feet = target.feet;
      if (t < 14) gather(from, p, t);
      // Attack recovery and landing have their own load curves.
      if (!braking) return p;
      const catchWeight = ease(0, 4, t) * (1 - ease(4, 14, t)) * 0.32;
      const brace = (supportOf(from) === 0 ? 1 : -1) * catchWeight;
      const overrun = ease(0, 6, t) * (1 - ease(6, 15, t)) * 0.26;
      p.seat.x += 0.052 * brace;
      p.seat.z -= 0.105 * catchWeight;
      p.seat.y -= 0.069 * catchWeight;
      p.hips.z -= 3.7 * brace;
      p.ribs.y += 8.5 * overrun;
      p.ribs.x -= 5 * brace;
      p.grip.z -= 0.108 * overrun;
      p.grip.y -= 0.057 * overrun;
      p.sword.premultiply(turn(0, 6.7 * overrun, 2.1 * brace));
    }
    return p;
  }
  support(p: Pose, last: Pose, h: HeadingFrame, crossing = false) {
    this.contact.carry(p, last, h, this.side.active || crossing);
  }
}

// When forward input ends with the right boot already passing the planted
// left, finish that step before gathering. The hilt settles after the hips.
export function catchPlunge(p: Pose, from: Pose, t: number) {
  if (t >= 16) return;
  const right = from.feet[1];
  const lead = { ...right, y: Math.min(right.y, -0.27), clearance: 0, pitch: 0 };
  p.feet[0] = { ...from.feet[0] };
  p.feet[1] =
    t <= 3 ? strideTo(right, lead, t / 3, 0) : strideTo(lead, p.feet[1], (t - 8) / 8, 0.06);
  const weight = ease(0, 4, t) * (1 - ease(4, 13, t));
  const steel = ease(1, 6, t) * (1 - ease(6, 16, t));
  p.seat.z -= 0.052 * weight;
  p.seat.y -= 0.058 * weight;
  p.ribs.y += 4 * steel;
  p.grip.z -= 0.043 * steel;
}

// Roll both planted boots before lifting. Use actual travel so a collision
// that shortens the bound cannot pull the trailing leg back a second time.
export function pushFromPlunge(p: Pose, last: Pose, h: HeadingFrame, age: number) {
  if (age >= 5) return;
  for (const side of sides) {
    const slot = side.slot;
    if (age === 0) {
      p.feet[slot].clearance = 0;
      p.feet[slot].pitch = slot === 0 ? 35 : 12;
      continue;
    }
    const prev = rotated(last.feet[slot], h.spin);
    const start = rock(prev, side, age === 1 ? (slot === 0 ? 52 : 26) : prev.pitch);
    start.y = Math.min(0.5, start.y - h.step.y);
    start.x -= h.step.x;
    p.feet[slot] = strideTo(start, p.feet[slot], age / 5, 0.025);
  }
}

// Evasion is a long low bound or a shorter lateral step with target lock.
// The leading foot catches the weight as the actual displacement winds down.
export function bound(from: Pose, world: World, h: HeadingFrame) {
  const { action, age } = world.fighter;
  if (action.kind !== 'DODGE') return from;
  const f = (age + 1) / action.duration;
  const run = lowCarry();
  // A rock may cancel this tick's displacement. Follow the committed dash
  // in the current view frame even when there is no step to normalise.
  const { x, y } = local(h.face, Math.sin(action.angle), -Math.cos(action.angle));
  const drive = ease(0, 0.22, f),
    catching = ease(0.52, 0.87, f);
  const low = drive * (1 - 0.83 * ease(0.77, 1, f));
  const side = Math.abs(x) > 0.34 ? Math.sign(x) : -1;
  const flight = ease(0.18, 0.48, f) * (1 - ease(0.51, 0.78, f));
  run.seat.set(0.066 * x * low, 0.043 * y * low, 0.989 - 0.167 * low + 0.058 * flight);
  run.hips.set(side * 11, 8, 4 * x);
  run.ribs.set(-18 + 4 * side, 17 - y * 9, -2 + 10 * x);
  run.look.set(0, 8, 4 * x);
  const load = ease(0.11, 0.42, f) - ease(0.52, 0.94, f);
  const lag = ease(0.21, 0.5, f) - ease(0.63, 1, f);
  run.arms[0].forward += 0.012 * load;
  run.arms[1].pole.set(-0.45 - 0.15 * x, 0.38 + 0.18 * load, -1);
  run.arms[0].pole.set(-0.13 - 0.12 * x, -0.98, -0.16);
  run.grip.set(
    -0.193 + x * (0.098 * low - 0.021 * load),
    -0.386 - 0.031 * load + 0.057 * y,
    run.seat.z + 0.094 + load * 0.018,
  );
  run.sword.premultiply(turn(8 - x * (3 * load - 3 * lag), 3 * lag, 4 * load - 5 * lag));
  for (const s of sides) {
    const ahead = s.sign === side;
    const reach = ahead
      ? mix(0.19, 0.35, catching) - 0.087 * flight
      : mix(-0.52 + 0.145 * Math.abs(x), -0.16, catching) + 0.095 * flight;
    run.feet[s.slot] = foot([
      s.sign * 0.13 + x * reach,
      y * reach - x * s.sign * 0.121,
      ahead
        ? (0.098 + 0.101 * flight) * (1 - catching)
        : (0.084 + 0.109 * flight) * ease(0.05, 0.29, f) * (1 - ease(0.64, 1, f)),
      s.sign * 7 + x * 13,
      ahead ? mix(17, -6, catching) : mix(58, 28, catching) * Math.max(0, -y),
      s.sign * 12 + x * 11,
    ]);
  }
  const b = blend(
    from,
    run,
    drive,
    ease(0, 0.26, f),
    ease(0.02, 0.3, f),
    ease(0.04, 0.35, f),
    ease(-0.04, 0.19, f),
  );
  b.length = mix(from.length, 0.94, drive);
  return b;
}
