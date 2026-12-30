import { ease, mix, sides, type Pose } from './pose';
import { lateralSupport } from './stride';

// On a change of bearing the ground mark is still owned by Stance. Only
// redirect the swing, starting with the velocity of the last two drawings.
export class SideTransfer {
  private direction = 0;
  private previous: Pose | undefined;
  private turn:
    | {
        start: Pose;
        before: Pose;
        distance: number;
        ticks: number;
        reversed: boolean;
        opening: boolean;
      }
    | undefined;

  get active() {
    return this.direction !== 0;
  }

  reset() {
    this.previous = undefined;
    this.turn = undefined;
    this.direction = 0;
  }

  apply(p: Pose, last: Pose | undefined, direction: number, distance: number, entry: boolean) {
    // Rhythm calls for the right foot first. Only the opening left
    // recovery can continue through that contact.
    if (direction !== this.direction) {
      this.turn =
        direction && last && this.previous
          ? {
              start: last,
              before: this.previous,
              distance: 0,
              ticks: 0,
              reversed: this.active,
              opening:
                entry &&
                direction < 0 &&
                last.feet[1].clearance === 0 &&
                last.feet[0].clearance > 0,
            }
          : undefined;
      this.direction = direction;
    }
    this.previous = last;
    if (!this.turn) return;

    const { start, before, reversed, opening } = this.turn;
    // The opening push leaves the rear knee far outside the new track.
    // Let it fold through the opposite landing, without delaying that strike.
    const planted = start.feet.findIndex((f) => f.clearance === 0);
    this.turn.distance += distance;
    // Scuffing a wall must not extrapolate the incoming velocity indefinitely.
    const t = ++this.turn.ticks;
    const progress = Math.max(t / 8, this.turn.distance / lateralSupport);
    const u = Math.min(1, progress);
    const recovery = opening ? Math.min(1, progress / 1.75) : u;
    if (recovery >= 1) {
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
      const trailing = opening && slot !== planted && goal.clearance > 0;
      const phase = trailing ? recovery : u;
      const blend = trailing ? ease(0, 1, phase) : follow;
      // Dissipate the sideways push as the boot leaves its mark. Carrying
      // it at full speed would force both knees to catch up at mid-swing.
      const inertia = opening ? (t * (1 - phase) ** 2) / (1 + t) : carry;
      for (const key of ['y', 'pitch', 'yaw', 'aim'] as const) {
        goal[key] = mix(a[key], goal[key], blend) + (a[key] - b[key]) * inertia;
      }
      // The swing target itself is moving inwards. Ease out the remaining
      // offset as that knee passes, without postponing both feet together.
      const gather = trailing ? phase * (2 - phase) : follow;
      goal.x = mix(a.x, goal.x, gather) + (a.x - b.x) * inertia;
      if (!reversed && goal.clearance > 0) {
        const lift = a.clearance ? 0 : (opening ? 0.018 : 0.055) * arc;
        const incoming = Math.max(-a.clearance / 3, a.clearance - b.clearance);
        goal.clearance = mix(a.clearance, goal.clearance, blend) + incoming * inertia + lift;
      }
      if (reversed && planted >= 0 && slot !== planted && goal.clearance > 0) {
        // Gather the free knee under the belt while the loaded toe stays put.
        goal.x -= direction * Math.min(0.13, Math.max(0, direction * goal.x) * 0.4) * arc;
      }
    }
    // On reversal the stride clock already carries the vertical velocity.
    // Yield further only over a boot that is actually bearing weight.
    const x = mix(start.seat.x, p.seat.x, follow) + (start.seat.x - before.seat.x) * carry;
    const catchLoad = planted >= 0;
    const z = reversed
      ? p.seat.z - (catchLoad ? 0.009 * arc : 0)
      : mix(start.seat.z, p.seat.z, follow) + (start.seat.z - before.seat.z) * carry;
    const shift = x - p.seat.x - (reversed ? direction * 0.041 * arc : 0);
    p.grip.x += shift;
    p.seat.x += shift;
    p.grip.z += z - p.seat.z;
    p.seat.z = z;
  }
}
