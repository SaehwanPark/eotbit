import { Vector3 } from 'three';
import { lowCarry, strideLoad } from './carry';
import { toeRoll } from './legs';
import { deg, ease, mix, saturate, sides, study, type Foot, type Pose, type Side } from './pose';

export type Pace = 'jog' | 'sprint' | 'guard';
export const stepSize = { jog: 1.48, sprint: 2.2, guard: 0.79 };
const lead = { jog: 0.356, sprint: 0.316, guard: 0.369 };
const contact = { jog: 0.977, sprint: 1.018, guard: 0.846 };
const baseWidth = { jog: 0.115, sprint: 0.09, guard: 0.205 };
const tau = 2 * Math.PI;
export const lateralSupport = 0.6;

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

// A lateral push ends beside the other ankle. A retreat rolls from toe
// to heel, with less travel available ahead of the knee than behind it.
function trackLength(pace: Pace, dir: Vector3) {
  return 1 - 0.32 * Math.abs(dir.x) - (pace === 'guard' ? 0.12 : 0.36) * Math.max(0, dir.y);
}

function supportLength(pace: Pace, dir: Vector3) {
  const side = pace === 'guard' ? 0 : ease(0.48, 1, Math.abs(dir.x));
  return mix(contact[pace] * trackLength(pace, dir), 0.38, side);
}

export function cycle(pace: Pace, side: Side, phase: number, dir: Vector3) {
  const { sign, slot } = side;
  const run = pace === 'sprint',
    short = pace === 'guard';
  const progress = (phase + 1 - slot) % 2;
  const forward = Math.max(0, -dir.y);
  const track = trackLength(pace, dir);
  const across = short ? 0 : ease(0.48, 1, Math.abs(dir.x));
  const length = stepSize[pace];
  const support = supportLength(pace, dir);
  const range = mix(lead[pace] * track, 0.19, across);
  const span = progress * length;
  const speed = run ? 1 : short ? 0.32 : 0.74;
  const lateral = Math.abs(dir.x);
  const width = mix(baseWidth[pace] + lateral * 0.049, 0.28, across);
  const stride = span <= support;
  const toe = (run ? 67 : short ? 22 : 54) * forward + 12 * across;
  const heel = (run ? -5 : short ? -3 : -11) * forward - 4 * across;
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
          64 * forward + 17 * across,
          74 * forward + 21 * across,
          69 * forward + 17 * across,
          49 * forward + 11 * across,
          22 * forward + 6 * across,
          0,
          heel * 1.3,
          heel,
        ]) * (short ? 0.44 + 0.56 * (1 - ease(0, 0.18, t)) : 1);
    // Interpolate the ankle itself in flight. Roll offsets are meaningful
    // only at the two contacts. Pull the heel under the seat before reaching.
    const from = trail + toeRoll(trackBack ? -9 * dir.y : start) * -dir.y;
    const to = range + toeRoll(trackBack ? 20 * dir.y : heel) * -dir.y;
    const arc = track * (1 - 0.64 * across);
    const reach = (run ? 0.05 : 0.044) * arc;
    along = path(t, [
      from,
      from - speed * (run ? 0.186 : 0.131) * arc,
      from - speed * (run ? 0.16 : 0.117) * arc,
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
    if (!short) clearance *= 1 - 0.42 * across - 0.3 * Math.max(0, dir.y);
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
    foot.y += (short ? 1 : -1) * sign * dir.x * (0.114 + crossing * 0.25);
  }
  return { foot, planted: stride, progress };
}

// The outside boot catches wide. The other lands under the belt and
// pushes away; both follow the same world-distance clock as the footfalls.
// Stagger the tracks fore/aft by anatomy, so reversing travel does not
// exchange the two knees in depth.
function lateralFoot(side: Side, phase: number, direction: number): Foot {
  const { slot, sign } = side;
  const span = ((phase + 1 - slot) % 2) * stepSize.jog;
  const leading = sign === direction;
  const reach = leading ? 0.495 : -0.05;
  const heel = leading ? -6 : 5;
  const toe = leading ? 22 : 28;
  const boot = {
    x: sign * reach - direction * span,
    y: -sign * 0.082,
    clearance: 0,
    yaw: sign * 10 + direction * 13,
    pitch: 0,
    aim: sign * 12 + direction * 9,
  };
  if (span <= lateralSupport) {
    const u = span / lateralSupport;
    boot.pitch = heel * (1 - ease(0, 0.28, u)) + toe * ease(0.45, 1, u);
  } else {
    const u = (span - lateralSupport) / (2 * stepSize.jog - lateralSupport);
    const release = reach - sign * direction * lateralSupport;
    // Fold the free knee before opening the stance for the opposite
    // contact. Avoid holding a fully extended leg out through the pass.
    boot.x =
      sign *
      path(
        u,
        leading
          ? [release, -0.035, 0.17, 0.35, 0.4, 0.34, 0.35, 0.485, reach]
          : [release, 0.51, 0.38, 0.32, 0.36, 0.4, 0.25, 0.045, reach],
      );
    boot.clearance = path(u, [0, 0.047, 0.09, 0.112, 0.092, 0.061, 0.04, 0.026, 0]);
    boot.pitch = path(u, [toe, 32, 29, 21, 14, 8, 3, heel, heel]);
  }
  const offset = roll(boot, side);
  boot.x += offset.x;
  boot.y += offset.y;
  return boot;
}

export function pacePose(
  pace: Pace,
  phase: number,
  dir: Vector3,
  balance = dir,
  lateral = 0,
): Pose {
  const sprint = pace === 'sprint',
    guard = pace === 'guard';
  const run = Number(sprint);
  const stamp = phase % 1;
  const sway = Math.sin(Math.PI * (phase + (sprint ? 0.115 : 0.046))),
    hit = Math.cos(tau * phase);
  const support = lateral ? lateralSupport : supportLength(pace, dir);
  const sink = lateral ? support / (2 * stepSize.jog) : sprint ? 0.245 : 0.31;
  const compress = 0.5 + 0.5 * Math.cos(tau * (stamp - sink));
  // The pelvis crosses onto the loaded hip before the chest follows.
  // Release through the toes, leaving the weapon briefly behind the rise.
  const high = lateral ? 0.95 : sprint ? 1.043 : guard ? 0.958 : 1.004;
  const bob = guard ? -0.028 * compress : -compress * (sprint ? 0.121 : lateral ? 0.06 : 0.077);
  const p = guard ? study('guard') : lowCarry();
  p.power += run * 0.15;
  p.seat.set(-(sprint ? 0.049 : 0.054) * sway, -0.016 * hit - 0.022 * run, high + bob);
  const stride = guard ? 0.46 : 1 - 0.43 * Math.abs(lateral || balance.x);
  // Only the support leg can push the pelvis across the track. The
  // other shoulder balances this impulse a little later on the pass.
  const load = (at: number) => {
    const step = (at + 2) % 2;
    const stance = ((step % 1) * stepSize[pace]) / support;
    return (step < 1 ? -1 : 1) * Math.sin(Math.PI * Math.min(stance, 1)) ** 2;
  };
  const pressure = guard ? 0 : load(phase) * stride;
  const counter = guard ? 0 : load(phase - 0.12) * stride;
  p.seat.x += 0.03 * pressure;
  const twist = Math.cos(Math.PI * (phase - 0.025)) * stride;
  p.hips.set((sprint ? 15 : 13) * twist, 3 + 6 * run, (sprint ? 5.2 : 4) * sway - 2.7 * pressure);
  p.ribs.x = -16 - Math.cos(Math.PI * (phase - 0.14)) * 6 * stride;
  p.ribs.y = 12 + 3.8 * compress - balance.y * (sprint ? 11 : 5);
  p.ribs.z = -2 - 3.4 * Math.sin(Math.PI * (phase - 0.06)) + balance.x * (5 + 3 * run);
  p.ribs.z += 3.3 * counter;
  p.look.x -= twist * 3;
  p.look.y += run * 5 + 1.6 * Math.sin(tau * (phase - 0.15));
  p.look.z -= sway * 1.2;
  if (!guard) strideLoad(p, phase, sprint, balance.x);
  for (const side of sides) {
    const boot = lateral ? lateralFoot(side, phase, lateral) : cycle(pace, side, phase, dir).foot;
    p.feet[side.slot] = boot;
    p.leaves[side.slot] = mix(-1.9, 0.4, saturate((boot.y + 0.27) / 0.62));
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
