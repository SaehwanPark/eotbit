import { ease, foot, mix, sides, type Pose } from './pose';
import { gather, rock, strideTo } from './stance';

// The first cut opens to the left. The other leg stays under the loaded
// shoulder until the boot that catches the swing has landed.
export function openStance(from: Pose, p: Pose, t: number) {
  const [left, right] = from.feet;
  const plant = foot([0.395, -0.093, 0, 24, 0, 28]);
  const brace = foot([-0.351, 0.102, 0, -14, 0, -19]);
  if (right.clearance > 0) {
    p.feet = [plant, brace];
    gather(from, p, t, 4, 6);
  } else {
    p.feet[0] = strideTo(left, plant, t / 6, 0.048);
    p.feet[1] = strideTo(right, brace, (t - 9) / 8, 0.05);
  }
}

// As the blade rises the right leg takes the weight. This frees the
// trailing foot to step back DURING the arrest, even if the player stops
// after two cuts. It never needs to rush back during the overhead stroke.
export function reverseStance(from: Pose, p: Pose, t: number) {
  const [left, right] = from.feet;
  const brace = foot([-0.365, -0.185, 0, -18, 0, -22]);
  const toe = rock(foot([0.223, 0.675, 0, 17, 0, 16]), sides[0], 22);
  const delay = left.clearance === 0 ? 0 : 3;
  const weight = strideTo(left, { ...left, clearance: 0 }, t / 3, 0);
  p.feet[1] = strideTo(right, brace, (t - delay) / 6, 0.061);
  p.feet[0] = strideTo(weight, toe, (t - 10) / 14, 0.107);
}

export function driveStance(from: Pose, p: Pose, t: number, recovery: number) {
  const [back, front] = from.feet;
  const catchFoot = foot([-0.244, -0.492, 0, -7, 0, -10]);
  // A late third press can arrive mid-gather. Finish that support first.
  const delay = back.clearance === 0 ? 0 : 3;
  const set = strideTo(back, { ...back, clearance: 0 }, t / 3, 0);
  const lifted = mix(set.pitch, 39, ease(5, 14, t));
  const drive = rock(set, sides[0], lifted);
  p.feet[1] = strideTo(front, catchFoot, delay ? (t - delay) / 4 : t / 6, 0.087);
  p.feet[0] = strideTo(drive, foot([0.207, 0.159, 0, 12, 4, 15]), (recovery - 5) / 13, 0.093);
}
