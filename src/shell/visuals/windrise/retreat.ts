import type { HeadingFrame } from './heading';
import { ease, mix, sides, type Pose } from './pose';
import { cycle, stepSize, type Pace } from './stride';

export class Retreat {
  private previous: Pose | undefined;
  private lateral = 0;
  private back = false;
  private opening = false;
  private release: undefined | { start: Pose; tick: number };
  private turn:
    undefined | { start: Pose; before: Pose; lateral: number; duration: number; tick: number };
  brakeSpeed: number | undefined;

  reset() {
    this.opening = false;
    this.previous = undefined;
    this.lateral = 0;
    this.back = false;
    this.release = this.turn = undefined;
    this.brakeSpeed = undefined;
  }

  apply(
    p: Pose,
    last: Pose | undefined,
    h: HeadingFrame,
    pace: Pace | undefined,
    free: boolean,
    lateral: number,
    time: number,
    phase: number,
  ) {
    const back =
      free &&
      pace === 'jog' &&
      !h.bias &&
      !h.spin &&
      h.direction.y > 0 &&
      Math.abs(h.direction.x) < 1e-5;
    if (time === 0) {
      this.opening = back && !!last?.feet.every((f) => f.clearance === 0);
      this.brakeSpeed =
        free && !pace && this.back && last && this.previous
          ? last.seat.z - this.previous.seat.z
          : undefined;
    }
    if (!back || !last) {
      this.opening = false;
      this.release = this.turn = undefined;
    } else {
      if (this.lateral && this.previous && last.feet.every((f) => f.clearance > 0)) {
        const remaining = (1 - (phase % 1)) * stepSize.jog;
        this.turn = {
          start: last,
          before: this.previous,
          lateral: this.lateral,
          duration: Math.min(10, 1 + Math.ceil(remaining / h.distance)),
          tick: 0,
        };
      }
      if (this.turn) this.redirect(p, h, phase, this.turn);
      // Only bridge departure from the initial planted mark. Add clearance so the extended knee has room to fold.
      if (this.opening && time < 6 && last.feet[0].clearance === 0 && p.feet[0].clearance > 0)
        this.release = { start: last, tick: 0 };
      if (this.release) {
        const a = this.release.start.feet[0],
          goal = p.feet[0];
        const t = ++this.release.tick,
          u = t / 5;
        goal.x = mix(a.x, goal.x, ease(0, 1, u));
        goal.y = mix(a.y, goal.y, ease(0, 1, u)) - h.distance * t * (1 - u) ** 2;
        goal.clearance += 0.024 * 16 * (u * (1 - u)) ** 2;
        if (t >= 5) this.release = undefined;
      }
    }
    this.previous = last;
    this.back = back;
    this.lateral = lateral * h.distance;
  }

  private redirect(p: Pose, h: HeadingFrame, phase: number, turn: NonNullable<Retreat['turn']>) {
    const { start, before, duration } = turn;
    const t = ++turn.tick;
    if (t >= duration || p.feet.some((f) => f.clearance === 0)) {
      this.turn = undefined;
      return;
    }
    const u = t / duration,
      f = ease(0, 1, u),
      carry = t * (1 - u) ** 2;
    const shift =
      mix(start.seat.z, p.seat.z, f) + (start.seat.z - before.seat.z) * carry - p.seat.z;
    p.seat.z += shift;
    p.grip.z += shift;
    p.ribs.lerp(start.ribs, 1 - f);
    // Aim at the future strike rather than chasing a moving target.
    // Subtract the new root step from the incoming world velocity.
    const stride = h.distance / stepSize.jog;
    const end = phase + (duration - t) * stride;
    for (const side of sides) {
      const a = start.feet[side.slot],
        b = before.feet[side.slot],
        goal = p.feet[side.slot];
      const target = cycle('jog', side, end, h.direction).foot;
      const next = cycle('jog', side, end + stride, h.direction).foot;
      for (const k of ['x', 'y', 'pitch', 'yaw', 'aim', 'clearance'] as const) {
        const delta = k === 'x' ? turn.lateral : k === 'y' ? -h.distance : 0;
        const velocity = a[k] - b[k] + delta;
        const incoming = k === 'x' ? velocity / (1 + t * 0.7) : velocity;
        goal[k] =
          mix(a[k], target[k], f) + incoming * carry - (next[k] - target[k]) * t * u * (1 - u);
      }
      goal.clearance = Math.max(goal.clearance, a.clearance * (1 - f) * 0.4);
    }
  }
}
