import { ease, mix, sides, type Pose } from './pose';
import { lateralSupport } from './stride';

// On a change of bearing the ground mark is still owned by Stance. Only
// redirect the swing, starting with the velocity of the last two drawings.
export class SideTransfer {
  private direction = 0;
  private previous: Pose | undefined;
  private turn:
    { start: Pose; before: Pose; distance: number; ticks: number; reversed: boolean } | undefined;

  get active() {
    return this.direction !== 0;
  }

  reset() {
    this.previous = undefined;
    this.turn = undefined;
    this.direction = 0;
  }

  apply(p: Pose, last: Pose | undefined, direction: number, distance: number) {
    if (direction !== this.direction) {
      this.turn =
        direction && last && this.previous
          ? { start: last, before: this.previous, distance: 0, ticks: 0, reversed: this.active }
          : undefined;
      this.direction = direction;
    }
    this.previous = last;
    if (!this.turn) return;

    const { start, before, reversed } = this.turn;
    // Rejoin within one support length without moving the next strike.
    this.turn.distance += distance;
    // Scuffing a wall must not extrapolate the incoming velocity indefinitely.
    const t = ++this.turn.ticks;
    const u = Math.max(t / 8, this.turn.distance / lateralSupport);
    if (u >= 1) {
      this.turn = undefined;
      return;
    }
    const follow = ease(0, 1, u);
    const carry = t * (1 - u) ** 2;
    const arc = 16 * (u * (1 - u)) ** 2;
    for (const { slot } of sides) {
      const a = start.feet[slot],
        b = before.feet[slot],
        goal = p.feet[slot];
      for (const key of ['x', 'y', 'pitch', 'yaw', 'aim'] as const) {
        goal[key] = mix(a[key], goal[key], follow) + (a[key] - b[key]) * carry;
      }
      if (!reversed && goal.clearance > 0) {
        const lift = a.clearance ? 0 : 0.055 * arc;
        const incoming = Math.max(-a.clearance / 3, a.clearance - b.clearance);
        goal.clearance = mix(a.clearance, goal.clearance, follow) + incoming * carry + lift;
      }
    }
    // On reversal the stride clock already carries the vertical velocity.
    // Yield further only over a boot that is actually bearing weight.
    const x = mix(start.seat.x, p.seat.x, follow) + (start.seat.x - before.seat.x) * carry;
    const catchLoad = start.feet.some((f) => f.clearance === 0);
    const z = reversed
      ? p.seat.z - (catchLoad ? 0.026 * arc : 0)
      : mix(start.seat.z, p.seat.z, follow) + (start.seat.z - before.seat.z) * carry;
    const shift = x - p.seat.x - (reversed ? direction * 0.041 * arc : 0);
    p.grip.x += shift;
    p.seat.x += shift;
    p.grip.z += z - p.seat.z;
    p.seat.z = z;
  }
}
