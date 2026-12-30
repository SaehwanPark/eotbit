import { Vector3 } from 'three';
import { deg, ease, mix, rotation, sides, type Foot, type Pose, type Side } from './pose';
import { rotated, type HeadingFrame } from './heading';
import { roll } from './stride';
import { rest } from './fitData';
import { hipOffset, legs } from './joints';
import { ankle } from './legs';

// Unroll a boot to its mark on the ground, then roll it forward at the new
// pitch. That mark has no velocity while it carries the body.
function pin(step: Foot, side: Side, pitch: number, h: HeadingFrame) {
  const prev = rotated(step, h.spin);
  const fixed = rock(prev, side, pitch);
  fixed.x -= h.step.x;
  fixed.y -= h.step.y;
  return fixed;
}

export function strideTo(a: Foot, b: Foot, t: number, lift: number): Foot {
  const f = ease(0, 1, t);
  const h = 4 * f * (1 - f);
  return {
    x: mix(a.x, b.x, f),
    y: mix(a.y, b.y, f),
    clearance: mix(a.clearance, b.clearance, f) + h * lift,
    yaw: mix(a.yaw, b.yaw, f),
    pitch: mix(a.pitch, b.pitch, f) + h * lift * 82,
    aim: mix(a.aim, b.aim, f),
  };
}

export function supportOf(p: Pose) {
  const [l, r] = p.feet;
  return l.clearance !== r.clearance ? Number(l.clearance > r.clearance) : Number(l.y > r.y);
}

// While arresting travel, let the foot still in flight meet the ground
// before lifting the old support foot. No frame blends two planted shoes.
export function gather(a: Pose, b: Pose, t: number, swing = 6, close = 8) {
  const support = supportOf(a);
  for (const { slot } of sides) {
    const { x, y, clearance } = a.feet[slot];
    const target = b.feet[slot];
    const f = slot === support ? (t - swing) / close : t / swing;
    const lift =
      Math.min(0.129, 0.25 * Math.hypot(x - target.x, y - target.y)) *
      (1 - ease(0.005, 0.13, clearance));
    const origin = { ...a.feet[slot] };
    if (slot === support && clearance > 0) {
      // A stop may come during the airborne phase. Land the lower boot
      // first instead of freezing it just above the ground for six ticks.
      const landing = ease(0, Math.min(3, swing), t);
      origin.clearance *= 1 - landing;
      origin.pitch *= 1 - 0.72 * landing;
    }
    b.feet[slot] = strideTo(origin, target, f, lift);
  }
}

// Rotate the boot about the contact patch while the knee drives forward.
// As in carry(), the pitch-zero mark stays on the very same stone.
export function rock(boot: Foot, side: Side, pitch: number): Foot {
  const delta = roll({ ...boot, pitch }, side).sub(roll(boot, side));
  return { ...boot, x: boot.x + delta.x, y: boot.y + delta.y, pitch };
}

// In a side run the boot can pass under the belt while the other leg
// opens. Keep the two tracks apart and allow room to bend the loaded knee.
function insideLimit(p: Pose, side: Side) {
  const other = p.feet[side.slot === 0 ? 1 : 0];
  return Math.max(-rest.hip[0], side.sign * other.x + 2 * rest.hip[0]);
}

function reachable(p: Pose, step: Foot, side: Side, lateral: boolean) {
  if (lateral) {
    const limb = legs[side.slot]!;
    const hip = hipOffset(rotation(p.hips), side.slot).add(p.seat);
    return (
      side.sign * step.x >= insideLimit(p, side) &&
      hip.distanceTo(ankle(step)) < limb.upper + limb.lower - 0.017
    );
  }
  const reach = Math.hypot(step.x - p.seat.x - 0.094 * side.sign, step.y - p.seat.y);
  return side.sign * step.x >= 0.066 && reach < 0.405 + Math.max(0, step.pitch) * 0.0032;
}

type Transfer = { start: Foot; t: number };
export class Stance {
  private readonly lifting = new Map<number, Transfer>();
  reset() {
    this.lifting.clear();
  }

  // Keep the planted foot in world space through heading changes. Lift it
  // early when a hard reversal would pull the leg through the opposite knee.
  carry(p: Pose, last: Pose, h: HeadingFrame, lateral: boolean) {
    for (const side of sides) {
      const { slot, sign } = side;
      const aim = p.feet[slot],
        prev = last.feet[slot];
      let flight = this.lifting.get(slot);
      if (!flight && prev.clearance === 0) {
        if (aim.clearance === 0) {
          const fixed = pin(prev, side, aim.pitch, h);
          if (
            (h.distance < 0.00001 && Math.abs(h.spin) < 0.0001) ||
            (reachable(p, fixed, side, lateral) && Math.abs(fixed.yaw) < 67)
          ) {
            fixed.aim = mix(fixed.aim, aim.aim, 0.23);
            p.feet[slot] = fixed;
            continue;
          }
        }
        // A turn can leave the actual mark outside the new track even
        // when the clock is just starting toe-off. Lift from that mark.
        const start = rotated(prev, h.spin);
        if (
          aim.clearance === 0 ||
          (lateral && Math.hypot(aim.x - start.x, aim.y - start.y) > h.distance)
        ) {
          flight = { start, t: 0 };
          this.lifting.set(slot, flight);
        }
      }
      if (flight) {
        if (flight.t > 0) flight.start = rotated(flight.start, h.spin);
        const t = ++flight.t / 5;
        // A reversing step can already be rising into the next swing.
        const gap = Math.hypot(aim.x - flight.start.x, aim.y - flight.start.y);
        const lift = lateral ? Math.min(0.092, gap * 0.25) : 0.092;
        p.feet[slot] = strideTo(flight.start, aim, t, lift);
        if (t >= 1) this.lifting.delete(slot);
      } else if (aim.clearance > 0) {
        // Lift-off from an unusual stance can be far from the periodic
        // stride. Let the foot catch up in the air, never across the floor.
        const from = rotated(prev, h.spin);
        const ray = new Vector3(aim.x - from.x, aim.y - from.y, aim.clearance - from.clearance);
        const d = ray.length();
        const f = Math.min(1, 0.124 / Math.max(d, 0.001));
        if (f < 1) {
          aim.x = mix(from.x, aim.x, f);
          aim.y = mix(from.y, aim.y, f);
          aim.clearance = mix(from.clearance, aim.clearance, f);
          aim.yaw = mix(from.yaw, aim.yaw, f);
          aim.aim = mix(from.aim, aim.aim, f);
          aim.pitch = mix(from.pitch, aim.pitch, f);
        }
      }
      const foot = p.feet[slot];
      if (foot.clearance > 0) {
        foot.x = sign * Math.max(lateral ? insideLimit(p, side) : 0.082, foot.x * sign);
        foot.y = Math.max(-0.58, Math.min(0.8, foot.y));
        foot.yaw = Math.max(-62, Math.min(62, foot.yaw));
        const twist = foot.yaw * deg;
        foot.aim += Math.sin(twist) * Math.abs(h.bias) * 7;
      }
    }
  }
}
