import { Quaternion, Vector3 } from 'three';
import type { Fighter } from '../../../simulation/fighter';
import {
  blade,
  blend,
  deg,
  ease,
  mix,
  reach,
  sides,
  study,
  turn,
  type Pose,
  type Triple,
} from './pose';
import { gather, strideTo } from './stance';

// Sweep through a forward arc between the two arrests, not through a
// straight chord between the hip and shoulder. The pelvis loads first.
function pass(a: Pose, b: Pose, t: number, mid: Triple, edge: Quaternion) {
  const drive = ease(-0.19, 0.72, t),
    chest = ease(-0.07, 0.88, t);
  const hands = ease(0.015, 0.94, t),
    steel = ease(0.065, 0.985, t);
  // The turn of the rib-cage catches the broad panel before the hands
  // cross it. The hanging weight still has to follow through the spring.
  const hem = b.cutFold > a.cutFold ? ease(0.035, 1.04, t) : ease(0.22, 1.31, t);
  const p = blend(a, b, drive, chest, hands, steel, drive, hem);
  const bow = midpoint(a.grip, b.grip, mid);
  p.grip.addScaledVector(bow, 4 * hands * (1 - hands));
  p.sword.copy(a.sword).slerp(edge, steel).slerp(edge.clone().slerp(b.sword, steel), steel);
  for (const { sign, slot } of sides) {
    const elbow = p.arms[slot];
    const open = Math.sin(hands * Math.PI);
    elbow.pole.lerp(new Vector3(sign * 0.8, -0.04, -0.88), open * 0.86);
    elbow.forward += open * 0.037;
    elbow.lift += open * 0.011;
  }
  return p;
}

function midpoint(a: Vector3, b: Vector3, mid: Triple) {
  return new Vector3(...mid).sub(a.clone().lerp(b, 0.5));
}

// The arrest settles a hand lower than the static study. Complete the
// turn of the loaded shoulder before asking the elbows for more reach.
function arrest() {
  const p = study('low');
  p.seat.x += 0.026;
  p.hips.x += 4;
  p.ribs.set(48, 28, 5);
  p.grip.set(0.44, -0.239, 0.885);
  p.arms[1].forward += 0.01;
  p.arms[1].lift -= 0.021;
  return p;
}

function first(from: Pose, t: number) {
  const load = study('high');
  load.hips.x = -22;
  load.ribs.set(-38, 15, 2);
  load.grip.set(-0.362, -0.285, 1.504);
  load.sword = blade([-0.62, -0.26, 0.743]);
  load.seat.set(-0.055, -0.019, 0.927);
  load.draft.set(30, 37, -16);
  load.arms[0].pole.set(0.33, -0.94, -0.18);
  const stop = arrest();
  const drawn = blend(
    from,
    load,
    ease(-0.4, 3.2, t),
    ease(0, 3.6, t),
    ease(0.1, 4, t),
    ease(0.25, 4.4, t),
  );
  drawn.grip.y -= 0.134 * Math.sin(Math.PI * ease(0, 4.81, t));
  const p = pass(
    drawn,
    stop,
    (t - 3.4) / 7.6,
    [0.03, -0.605, 1.143],
    blade([-0.23, -0.969, -0.12]),
  );
  p.hips.x += 4.7 * Math.sin(Math.PI * ease(3, 9, t));
  p.seat.x += 0.037 * Math.sin(Math.PI * ease(5, 13, t));
  gather(from, stop, t, 5, 6);
  p.feet = stop.feet;
  return p;
}

function second(from: Pose, t: number) {
  const load = arrest();
  load.seat.z -= 0.045;
  load.hips.x += 4;
  load.grip.z -= 0.03;
  const stop = study('high');
  const drawn = blend(
    from,
    load,
    ease(-0.6, 2.7, t),
    ease(0, 3, t),
    ease(0, 3.6, t),
    ease(0, 4, t),
  );
  const p = pass(
    drawn,
    stop,
    (t - 2.55) / 8.45,
    [-0.051, -0.526, 1.092],
    blade([0.046, -0.996, -0.04], -17),
  );
  const lift = Math.sin(Math.PI * ease(4, 11, t));
  p.arms[0].pole.lerp(new Vector3(0.51, -0.88, 0.227), lift * 0.88);
  p.arms[1].forward += lift * 0.039;
  p.ribs.x += 10.5 * Math.sin(Math.PI * ease(1, 10, t));
  p.seat.x -= 0.055 * Math.sin(Math.PI * ease(2, 13, t));
  // The right foot bears the change of direction while the left boot
  // picks up. The heel resets only after the hips have come around.
  p.feet[0] = strideTo(from.feet[0], stop.feet[0], t / 5, 0.038);
  p.feet[1] = strideTo(from.feet[1], stop.feet[1], (t - 5) / 6, 0.026);
  return p;
}

function third(from: Pose, t: number) {
  const top = study('crown'),
    stop = study('ground');
  // Cut in a vertical plane over the right knee. The centre stays
  // clear for the chest and the trailing arm during the follow-through.
  stop.seat.x = -0.064;
  stop.hips.x = -16;
  stop.ribs.x = -14;
  stop.look.x = -19;
  stop.feet[1].x = -0.251;
  stop.grip.set(-0.238, -0.509, 0.787);
  const draw = ease(0, 5.9, t);
  const drawn = blend(from, top, ease(0, 5, t), ease(0.3, 6.5, t), draw, ease(1.5, 7.4, t));
  drawn.grip.y -= 0.142 * Math.sin(draw * Math.PI);
  drawn.grip.z += 0.052 * Math.sin(draw * Math.PI);
  // Sweep the guard clear of the right temple, then trail the blade
  // behind the head. Its edge crosses vertical ahead of the hand drop.
  const over = blade([-0.292, -0.064, 0.955]);
  const edge = ease(0.45, 5.75, t);
  drawn.sword.copy(from.sword).slerp(over, edge).slerp(over.slerp(top.sword, edge), edge);
  const p = pass(
    drawn,
    stop,
    (t - 6.95) / 8.05,
    [-0.135, -0.635, 1.416],
    blade([-0.057, -0.526, 0.849], 43),
  );
  if (t >= 5.75) {
    const arc = -61.06 + 159 * ease(5.18, 11.35, t) + 17.94 * ease(10.3, 14, t);
    const down = Math.sin(ease(6, 12.9, t) * Math.PI);
    p.grip.z -= 0.123 * down;
    p.arms[1].lift += 0.024 * down;
    p.arms[1].forward += 0.016 * down;
    const plane = -18 * ease(6, 11.8, t);
    p.sword = blade(
      [0, -Math.sin(arc * deg), Math.cos(arc * deg)],
      99 * ease(6, 14, t),
    ).premultiply(turn(plane));
  }
  // Step behind first. Keep the rear toe pinned through the final drive.
  p.feet[0] = strideTo(from.feet[0], stop.feet[0], t / 8, 0.117);
  p.feet[1] = strideTo(from.feet[1], stop.feet[1], (t - 8) / 6, 0.105);
  const settle = ease(4.6, 8.8, t) * (1 - ease(8.8, 14.5, t));
  p.seat.y += 0.1 * settle;
  p.seat.x += 0.064 * settle;
  p.grip.y += 0.052 * settle;
  return p;
}

export function cut(from: Pose, f: Fighter) {
  const { action, age: t, now } = f;
  if (action.kind !== 'ATTACK') return from;
  const step = action.comboStep;
  const p = step === 1 ? first(from, t) : step === 2 ? second(from, t) : third(from, t);
  const brake = now - action.recoveryAt;
  const bounce = Math.max(0, Math.sin(ease(0, 9, brake) * Math.PI));
  const rise = ease(step === 3 ? 5 : 4, action.end - action.recoveryAt, brake);
  p.grip.z += bounce * (step === 2 ? -0.03 : 0.019) + rise * (step === 3 ? 0.217 : 0.045);
  p.grip.y += rise * 0.04;
  p.seat.z += rise * (step === 3 ? 0.152 : 0.023) - 0.018 * bounce;
  if (step === 3 && brake > 5) {
    p.feet[0] = strideTo(
      p.feet[0],
      { x: 0.215, y: 0.223, clearance: 0, pitch: 7, yaw: 12, aim: 15 },
      (brake - 5) / 12,
      0.098,
    );
    p.seat.x -= 0.047 * Math.sin(ease(4, 20, brake) * Math.PI);
  }
  const recoil = Math.sin(Math.PI * ease(1, 11, brake));
  p.ribs.y += 3.1 * recoil - rise * (step === 3 ? 13 : 3);
  p.ribs.x += (step === 1 ? 3.2 : step === 2 ? -3.2 : -1.6) * recoil;
  p.look.y -= rise * (step === 3 ? 20 : 4);
  p.sword.premultiply(
    turn(
      step === 3 ? 0 : (step === 2 ? -1 : 1) * (4 * bounce - 5 * rise),
      step === 3 ? 8 * rise : 0,
    ),
  );
  p.power = mix(from.power, 1, ease(0, action.activeAt - f.started, t)) - 0.24 * rise;
  p.length = mix(from.length, 1, ease(0, action.activeAt - f.started, t));
  return p;
}

export function release(from: Pose, f: Fighter) {
  const { action, age, started } = f;
  if (action.kind === 'RELEASE_RANGED') {
    const p = study('guard');
    p.ribs.set(-9, 18, 4);
    p.grip.set(-0.091, -0.531, 1.29);
    p.sword = blade([0.061, -0.962, 0.266]);
    p.arms = [
      reach([0.041, 0.028, [0.89, -0.17, -0.9]]),
      reach([0.062, 0.037, [-0.87, -0.23, -0.74]]),
    ];
    p.seat.z = 0.92;
    p.power = 1;
    return blend(
      from,
      p,
      ease(-0.8, 5, age),
      ease(0, 6, age),
      ease(0, 8, age),
      ease(0.3, 8, age),
      0,
    );
  }
  if (action.kind !== 'RELEASE_MELEE') return from;
  const left = study('low'),
    right = study('high');
  left.grip.set(0.341, -0.391, 1.117);
  left.sword = blade([0.92, -0.386, 0.05]);
  right.grip.set(-0.32, -0.432, 1.32);
  right.sword = blade([-0.922, -0.376, 0.096]);
  const loaded = blend(
    from,
    left,
    ease(0, 6, age),
    ease(0, 7, age),
    ease(0, 8, age),
    ease(0, 9, age),
  );
  loaded.grip.y -= 0.252 * Math.sin(Math.PI * ease(0, 8, age));
  const sweep = (age - action.activeAt + started) / (action.recoveryAt - action.activeAt - 1);
  const p = pass(loaded, right, sweep, [0, -0.625, 1.213], blade([0, -1, 0.008]));
  gather(from, left, age, 4, 5);
  p.feet = left.feet;
  p.power = 1.26;
  return p;
}
