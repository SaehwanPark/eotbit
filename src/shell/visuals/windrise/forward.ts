import type { HeadingFrame } from './heading';
import { sides, type Foot, type Pose, type Side } from './pose';
import { rock, strideTo } from './stance';
import { cycle, stepSize, type Pace } from './stride';

const rollRate = 10; // degrees per tick at toe-off
type Push = { side: Side; start: Foot; velocity: number; origin: number };

// Release from the last pinned mark. Roll the ankle over the toe before
// carrying the heel under the seat. Limit the end slopes so the boot
// cannot dip below the floor or reach back past the swing's turning point.
function recover(push: Push, end: Foot, next: Foot, ticks: number, duration: number) {
  const { start, velocity } = push;
  const u = ticks / duration;
  const boot = strideTo(start, end, u, 0);
  const tangent = (a: number, b: number) => ticks * (1 - u) * ((1 - u) * a - u * b);
  boot.y += tangent(velocity, Math.max(0, next.y - end.y));
  boot.pitch += tangent(rollRate, next.pitch - end.pitch);
  boot.clearance += tangent(
    0.08 * velocity,
    Math.min(next.clearance - end.clearance, (1.25 * end.clearance) / duration),
  );
  return boot;
}

export class ForwardTransfer {
  private previous: Pose | undefined;
  private push: Push | undefined;

  apply(p: Pose, last: Pose, h: HeadingFrame, pace: Pace, phase: number, time: number) {
    if (h.bias || h.spin || h.direction.y > 0 || Math.abs(h.direction.x) > 1e-5) return false;
    const rate = h.distance / stepSize[pace];
    // Only a planted trailing boot near its reach limit needs an early
    // release. Use two actual supports to measure travel in body space.
    if (!this.push && this.previous) {
      for (const side of sides) {
        const start = last.feet[side.slot],
          before = this.previous.feet[side.slot];
        if (start.clearance || before.clearance || start.y < 0.36) continue;
        const { progress } = cycle(pace, side, phase, h.direction);
        if (progress < 0.3 || progress > 0.55) continue;
        const travel = start.y - rock(before, side, start.pitch).y;
        const velocity = Math.max(
          0,
          travel + rock(start, side, start.pitch + rollRate).y - start.y,
        );
        this.push = { side, start, velocity, origin: progress - rate };
        break;
      }
    }
    this.previous = last;
    if (!this.push) return time < 5;
    const { side, origin } = this.push;
    const join = pace === 'sprint' ? 0.78 : 0.9;
    const { progress } = cycle(pace, side, phase, h.direction);
    if (progress >= join || progress <= origin) return false;
    const at = (t: number) => cycle(pace, side, 1 - side.slot + t, h.direction).foot;
    p.feet[side.slot] = recover(
      this.push,
      at(join),
      at(join + rate),
      (progress - origin) / rate,
      (join - origin) / rate,
    );
    return true;
  }
}
