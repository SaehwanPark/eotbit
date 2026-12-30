import { movement } from '../../../domain/combat/constants';
import { HZ } from '../../../simulation/fixedLoop';
import type { HeadingFrame } from './heading';
import { ease, foot, mix, sides, type Pose } from './pose';
import { rock, strideTo } from './stance';

// Pose X points left. Express both marks in the frame of the moving root.
// Abandon the drawing on a turn or obstruction, even if jog remains active.
export function rightBoundExit(p: Pose, from: Pose, h: HeadingFrame, t: number) {
  const step = movement.walkSpeed / HZ;
  if (t >= 14 || h.spin || h.bias || Math.abs(h.step.y) > 1e-5 || Math.abs(h.step.x + step) > 1e-5)
    return false;

  const [rear, lead] = from.feet;
  const push = rock(lead, sides[1], mix(lead.pitch, 0, ease(0, 2, t)) + 12 * ease(2, 4, t));
  push.x += step * t;
  // Roll off before the ankles converge. Approach the existing footfall
  // from above, easing out the remaining horizontal speed in world space.
  const strike = { ...p.feet[1], x: -0.435 - (14 - t) * step, y: 0.094, clearance: 0, pitch: -4 };
  p.feet[1] = strideTo(push, strike, (t - 4) / 10, 0.117);

  const catchFoot = foot([step * t - 0.46, 0.105, 0, 4, 0, 9]);
  const left = strideTo({ ...rear, x: rear.x + step * t }, catchFoot, t / 7, 0.089);
  p.feet[0] = strideTo(
    rock(left, sides[0], left.pitch + 13 * ease(8, 10, t)),
    p.feet[0],
    (t - 10) / 4,
    0.021,
  );

  // Yield to each support in turn. The grip rides with the pelvis while
  // the original torso and arm clocks keep running.
  const load = (start: number, peak: number, end: number) =>
    ease(start, peak, t) * (1 - ease(peak, end, t));
  const right = load(0, 3, 6);
  const leftLoad = load(6, 9, 14);
  const x = -0.039 * right + 0.032 * leftLoad;
  const z = -0.048 * right - 0.044 * leftLoad;
  p.seat.x += x;
  p.seat.z += z;
  p.grip.x += x;
  p.grip.z += z;
  return true;
}
