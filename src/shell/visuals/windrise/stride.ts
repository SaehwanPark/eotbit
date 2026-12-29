import { Vector3 } from 'three';
import { toeRoll } from './legs';
import {
  blade,
  blend,
  deg,
  ease,
  mix,
  reach,
  saturate,
  sides,
  study,
  turn,
  type Foot,
  type Pose,
  type Side,
} from './pose';

export type Pace = 'walk' | 'sprint' | 'guard';
const stepSize = { walk: 1.48, sprint: 2.2, guard: 0.79 };
const lead = { walk: 0.356, sprint: 0.316, guard: 0.369 };
const contact = { walk: 0.977, sprint: 1.018, guard: 0.846 };
const baseWidth = { walk: 0.115, sprint: 0.09, guard: 0.205 };
const tau = 2 * Math.PI;

// C1 interpolation of the flight of the boot between release and heel strike.
function path(t: number, values: number[]) {
  const f = t * (values.length - 1);
  const i = Math.min(Math.floor(f), values.length - 2);
  const r = f - i,
    a = values[i]!,
    b = values[i + 1]!;
  const u = (b - (values[i - 1] ?? 2 * a - b)) * 0.5;
  const v = ((values[i + 2] ?? 2 * b - a) - a) * 0.5;
  return mix(a, b, r * r * (3 - 2 * r)) + r * (1 - r) * ((1 - r) * u - r * v);
}

// Body-space support at pitch zero. The roll of the sole later moves the
// ankle, not the mark on the ground.
export function roll(step: Foot, side: Side) {
  const amount = toeRoll(step.pitch);
  const angle = (step.yaw - side.sign * 7.5) * deg;
  return new Vector3(Math.sin(angle) * amount, -Math.cos(angle) * amount, 0);
}

export function cycle(pace: Pace, side: Side, phase: number, dir: Vector3) {
  const { sign, slot } = side;
  const run = pace === 'sprint',
    short = pace === 'guard';
  const progress = (phase + 1 - slot) % 2;
  const forward = Math.max(0, -dir.y);
  const track = 1 - 0.32 * Math.abs(dir.x) - 0.12 * Math.max(0, dir.y);
  const length = stepSize[pace];
  const support = contact[pace] * track;
  const range = lead[pace] * track;
  const span = progress * length;
  const speed = run ? 1 : short ? 0.32 : 0.74;
  const lateral = Math.abs(dir.x);
  const width = baseWidth[pace] + lateral * 0.049;
  const stride = span <= support;
  const toe = (run ? 67 : short ? 22 : 54) * forward;
  const heel = (run ? -5 : short ? -3 : -11) * forward;
  const yaw = sign * (short ? 15 : run ? 2 : 6) + dir.x * (short ? 9 : 13);
  let along = range - span,
    clearance = 0,
    passing = 0,
    pitch: number;

  if (stride) {
    const f = span / support;
    pitch = heel * (1 - ease(0, 0.19, f)) + toe * ease(0.48, 1.16, f);
    if (dir.y > 0) pitch = 20 * dir.y * (1 - ease(0, 0.39, f)) - 9 * dir.y * ease(0.66, 1, f);
  } else {
    const t = (span - support) / (2 * length - support);
    // Flex the knee to clear the supporting shin. The heel traces
    // a shallow outside arc, returning to the same track at contact.
    if (!short) passing = Math.sin(Math.PI * t) ** 2 * forward;
    const trail = range - support;
    const start = toe * ease(0.48, 1.16, 1);
    const trackBack = dir.y > 0;
    pitch = trackBack
      ? dir.y * path(t, [-9, -10, -3, 0, 1, 5, 13, 23, 20])
      : path(t, [
          start,
          64 * forward,
          74 * forward,
          69 * forward,
          49 * forward,
          22 * forward,
          0,
          heel * 1.3,
          heel,
        ]) * (short ? 0.44 + 0.56 * (1 - ease(0, 0.18, t)) : 1);
    // Interpolate the ankle itself in flight. Roll offsets are meaningful
    // only at the two contacts. Pull the heel under the seat before reaching.
    const from = trail + toeRoll(trackBack ? -9 * dir.y : start) * -dir.y;
    const to = range + toeRoll(trackBack ? 20 * dir.y : heel) * -dir.y;
    const reach = (run ? 0.05 : 0.044) * track;
    along = path(t, [
      from,
      from - speed * (run ? 0.186 : 0.131) * track,
      from - speed * (run ? 0.16 : 0.117) * track,
      from * 0.58,
      -0.085 * track,
      to * 0.34,
      to + reach * 0.47,
      to + reach,
      to,
    ]);
    clearance = Math.max(
      0,
      path(
        t,
        run
          ? [0, 0.141, 0.294, 0.35, 0.303, 0.192, 0.103, 0.04, 0]
          : short
            ? [0, 0.039, 0.063, 0.087, 0.091, 0.076, 0.058, 0.038, 0]
            : [0, 0.08, 0.166, 0.193, 0.143, 0.093, 0.057, 0.025, 0],
      ),
    );
  }
  const aim = sign * (short ? 19 : 4 + 9 * passing) + dir.x * 13;
  const foot: Foot = {
    x: sign * (width + 0.041 * passing) + dir.x * along,
    y: dir.y * along,
    clearance,
    pitch,
    yaw,
    aim,
  };
  if (stride) {
    const offset = roll(foot, side);
    foot.x += offset.x;
    foot.y += offset.y;
  }
  // Sideways and backward travel shorten the crossover rather than locking
  // the ankles on the other side of the body.
  if (lateral > 0.08) {
    const crossing = Math.max(0, 0.086 - sign * foot.x);
    foot.x += sign * crossing;
    foot.y += sign * dir.x * (0.114 + crossing * 0.25);
  }
  return { foot, planted: stride, progress };
}

function carry(run: number) {
  const w = study('guard');
  w.ribs.set(-15, 12, -1);
  w.hips.set(1, 3, 0);
  w.look.set(-3, 4, 1);
  w.grip.set(-0.282, -0.436, 1.309);
  w.sword.copy(blade([-0.549, -0.364, 0.752]));
  w.arms = [reach([0.048, 0.019, [0.21, -0.81, -0.23]]), reach([0.009, 0.004, [-0.19, 0.42, -1]])];
  w.draft.set(27, 30, -14);
  return blend(w, study('sprint'), run);
}

export function pacePose(pace: Pace, phase: number, dir: Vector3): Pose {
  const sprint = pace === 'sprint',
    guard = pace === 'guard';
  const run = Number(sprint);
  const stamp = phase % 1;
  const sway = Math.sin(Math.PI * (phase + (sprint ? 0.115 : 0.046))),
    hit = Math.cos(tau * phase);
  const compress = 0.5 + 0.5 * Math.cos(tau * (stamp - (sprint ? 0.245 : 0.31)));
  // The pelvis crosses onto the loaded hip before the chest follows.
  // Release through the toes, leaving the weapon briefly behind the rise.
  const high = sprint ? 1.043 : guard ? 0.958 : 1.004;
  const bob = guard ? -0.028 * compress : -compress * (sprint ? 0.121 : 0.077);
  const p = carry(run);
  p.seat.set(-(sprint ? 0.049 : 0.054) * sway, -0.016 * hit - 0.022 * run, high + bob);
  const stride = guard ? 0.46 : 1;
  // Only the support leg can push the pelvis across the track. The
  // other shoulder balances this impulse a little later on the pass.
  const load = (at: number) => {
    const step = (at + 2) % 2;
    const stance = ((step % 1) * stepSize[pace]) / contact[pace];
    return (step < 1 ? -1 : 1) * Math.sin(Math.PI * Math.min(stance, 1)) ** 2;
  };
  const pressure = guard ? 0 : load(phase) * Math.max(0, -dir.y);
  const counter = guard ? 0 : load(phase - 0.12) * Math.max(0, -dir.y);
  p.seat.x += 0.03 * pressure;
  const twist = Math.cos(Math.PI * (phase - 0.025)) * stride;
  p.hips.set((sprint ? 15 : 13) * twist, 3 + 6 * run, (sprint ? 5.2 : 4) * sway - 2.7 * pressure);
  p.ribs.x = (sprint ? -17 : -15) - Math.cos(Math.PI * (phase - 0.153)) * 11 * stride;
  p.ribs.y = (sprint ? 32 : 12) + 4.1 * compress - 6 * (1 + dir.y);
  p.ribs.z = -1 - 5 * run - 4.4 * Math.sin(Math.PI * (phase - 0.06)) + dir.x * 6;
  p.ribs.z += 3.3 * counter;
  p.look.x -= twist * 3;
  p.look.y += 1.6 * Math.sin(tau * (phase - 0.15));
  p.look.z -= sway * 1.2;
  if (!guard) {
    // Right support brings the left shoulder through. Carry the pommel
    // across with it, then fold the right elbow back past the ribs.
    const drive = Math.cos(Math.PI * (phase - 0.153));
    const follow = Math.cos(Math.PI * (phase - 0.24));
    const push = (sprint ? 1 : 0.67) * Math.max(0, -dir.y);
    const extension = push * follow;
    p.arms[0].forward += push * (0.032 + 0.021 * drive);
    p.arms[1].forward += push * (0.048 - 0.015 * drive);
    p.arms[1].lift -= push * 0.023 * drive;
    p.arms[1].pole.set(-0.29 - 0.11 * extension, 0.46, -1);
    p.arms[0].pole.z -= 0.12 * push * (1 - follow);
    p.grip.x += 0.047 * push + 0.018 * extension + 0.22 * p.seat.x;
    p.grip.y += 0.7 * p.seat.y - 0.018 * push - 0.084 * extension;
    p.grip.z += 0.8 * bob - 0.034 * extension - 0.021 * push * Math.sin(tau * (phase - 0.14));
    // Keep the running hilt inside the shoulder line. Reclaim more
    // depth on the reach so the sword-side elbow can still bend.
    if (sprint) {
      p.grip.x += 0.085;
      p.grip.y += 0.04 + 0.02 * extension;
    }
    // Let the point trail the hands as they rebound from compression.
    p.sword.premultiply(
      turn(
        3 * extension,
        (sprint ? -5 : 9) * push + 5 * extension + 3 * Math.sin(tau * (phase - 0.14)),
        (sprint ? -3 : -6) * push,
      ),
    );
  }
  for (const side of sides) {
    const step = cycle(pace, side, phase, dir);
    p.feet[side.slot] = step.foot;
    p.leaves[side.slot] = mix(-1.9, 0.4, saturate((step.foot.y + 0.27) / 0.62));
  }
  return p;
}

export class Rhythm {
  phase = 1.25;
  private active = false;
  advance(pace: Pace | undefined, distance: number, stamp = false) {
    if (!pace) {
      this.active = false;
      return;
    }
    if (!this.active) this.phase = pace === 'sprint' ? 1.3 : 1.25;
    this.phase = (this.phase + distance / stepSize[pace]) % 2;
    // Use the existing audio cue only as a contact clock. Ignore the
    // intermediate pivot strike, which has a separate bearing.
    if (stamp && this.phase % 1 > 0.75) this.phase = Math.ceil(this.phase) % 2;
    this.active = true;
  }
}
