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
import { gather } from './stance';
import { driveStance, openStance, reverseStance } from './footwork';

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

// The low guard turns into the beginning of the return cut during
// recovery. The attack button never has to snap the elbows back to a key.
function lowGuard() {
  const p = study('low');
  p.seat.set(0.122, -0.045, 0.862);
  p.hips.set(24, 9, -4);
  p.ribs.set(50, 26, 5);
  p.grip.set(0.457, -0.262, 0.902);
  p.arms[1].forward += 0.015;
  p.arms[1].lift -= 0.019;
  return p;
}

function first(from: Pose, t: number) {
  const load = study('high');
  load.hips.set(-19, 7, 4);
  load.ribs.set(-40, 14, 1);
  load.grip.set(-0.359, -0.309, 1.518);
  load.sword = blade([-0.62, -0.26, 0.743]);
  load.seat.set(-0.078, 0.037, 0.906);
  load.draft.set(18, 9, -5);
  load.arms[0].pole.set(0.33, -0.94, -0.18);
  const drawn = blend(
    from,
    load,
    ease(0, 3, t),
    ease(0, 3.8, t),
    ease(0.1, 4.2, t),
    ease(0.3, 4.6, t),
  );
  drawn.grip.y -= 0.121 * Math.sin(Math.PI * ease(0, 4.8, t));
  const stop = lowGuard();
  stop.draft.copy(load.draft);
  const p = pass(
    drawn,
    stop,
    (t - 1.65) / 9.8,
    [0.037, -0.613, 1.195],
    blade([-0.15, -0.979, -0.096]),
  );
  // The back of the turning torso sweeps right as the hands travel left.
  // Let the ribs unwind ahead of the cloth when the guard returns.
  p.cutFold = 0;
  p.firstFold = ease(0, 11, t);
  p.firstTurn = 1 - 0.18 * ease(16, 28, t);
  openStance(from, p, t);
  // Load the outside knee, then bring the pommel forward under the
  // left elbow. The point trails as the leading shoulder opens again.
  const catchWeight = Math.sin(Math.PI * ease(6, 20, t));
  const coil = ease(13, 27, t);
  p.seat.x += 0.043 * catchWeight - 0.047 * coil;
  p.seat.z -= 0.048 * catchWeight;
  p.hips.x -= 14 * coil;
  p.ribs.x += 5 * catchWeight - 10 * ease(16, 28, t);
  p.ribs.y -= 6 * coil;
  // Carry the joined hands past the lead thigh. The rear elbow folds
  // towards the body as the sword hand reaches across the breastplate.
  p.arms[1].forward += 0.008 * catchWeight;
  p.arms[0].pole.lerp(new Vector3(0.4, 0.86, -0.12), catchWeight);
  p.grip.x += 0.061 * (catchWeight - coil);
  p.grip.y += 0.043 * catchWeight - 0.14 * coil;
  p.grip.z += 0.055 * coil;
  p.arms[0].pole.lerp(new Vector3(0.88, 0.11, -0.58), coil);
  p.sword.premultiply(turn(-13 * ease(16, 29, t)));
  return p;
}

function second(from: Pose, t: number) {
  const high = study('high');
  high.seat.set(-0.122, -0.049, 0.883);
  high.hips.set(-23, 6, 3);
  high.ribs.set(-45, 14, 4);
  high.grip.set(-0.409, -0.261, 1.584);
  // If the chain has been delayed the fighter may already have relaxed.
  // In that case the hands must clear the breastplate on the way back.
  const load = from.grip.x > 0.2 ? from : lowGuard();
  const drawn = blend(from, load, ease(0, 2, t), ease(0, 2.6, t), ease(0, 3, t));
  if (load !== from) drawn.grip.y -= 0.17 * Math.sin(Math.PI * ease(0, 3, t));
  const p = pass(
    drawn,
    high,
    (t - 0.72) / 11.9,
    [-0.009, -0.603, 1.134],
    blade([0.035, -0.999, -0.064], -12),
  );
  const open = Math.sin(Math.PI * ease(1, 10, t));
  p.arms[0].pole.lerp(new Vector3(0.55, -0.82, 0.24), open * 0.84);
  p.arms[1].forward += open * 0.036;
  p.ribs.x += 9 * open;
  p.seat.z -= 0.053 * Math.sin(Math.PI * ease(0, 9, t));
  reverseStance(from, p, t);

  // The high arrest continues into a turn back to centre. Unwind from
  // below as the rear toe arrives. The hilt floats up after the ribs.
  const brace = Math.sin(Math.PI * ease(7, 24, t));
  const unwind = ease(16, 26, t);
  const follow = ease(18, 27, t);
  p.seat.x += 0.103 * unwind - 0.039 * brace;
  p.seat.y += 0.095 * unwind;
  p.seat.z += 0.047 * brace;
  p.hips.x += 18 * unwind;
  p.ribs.x += 13 * follow;
  p.grip.x += 0.091 * follow;
  p.grip.y -= 0.079 * follow;
  p.grip.z += 0.072 * follow;
  p.sword.premultiply(turn(0, -10 * ease(19, 27, t)));
  return p;
}

function third(from: Pose, t: number, recovery: number) {
  const top = study('crown');
  top.seat.set(0.039, 0.054, 0.88);
  top.sword = blade([0, 0.682, 0.731]);
  top.hips.set(7, 6, -3);
  top.ribs.set(-3, 9, 1);
  top.grip.set(-0.034, -0.292, 1.845);
  const draw = ease(0, 5.5, t);
  const drawn = blend(from, top, ease(0, 4, t), ease(0.3, 5, t), draw, ease(1, 6, t));
  drawn.grip.y -= 0.117 * Math.sin(draw * Math.PI);
  const over = blade([-0.275, -0.1, 0.956]);
  const edge = ease(0.3, 5, t);
  drawn.sword.copy(from.sword).slerp(over, edge).slerp(over.slerp(top.sword, edge), edge);

  const stop = study('ground');
  stop.seat.set(-0.092, -0.121, 0.702);
  stop.hips.set(-17, 12, 4);
  stop.ribs.set(-16, 41, 0);
  stop.look.x = -19;
  stop.grip.set(-0.241, -0.601, 0.81);
  const p = pass(
    drawn,
    stop,
    (t - 5.35) / 9.98,
    [-0.148, -0.689, 1.349],
    blade([-0.057, -0.526, 0.849], 43),
  );
  // Reach past the visor while the pommel still points at the face.
  // Once the edge is below horizontal the elbows can fold in again.
  const reachPast = ease(5, 8, t) * (1 - ease(9, 13, t));
  p.grip.y -= 0.153 * reachPast;
  p.arms[0].forward += 0.023 * reachPast;
  // The hands lead the long edge. The right heel is down before the
  // blade accelerates past the crown and the hips travel over that knee.
  if (t >= 5) {
    const arc = -43 + 142 * ease(5, 10.5, t) + 17 * ease(9, 14, t);
    const down = Math.sin(ease(6, 14, t) * Math.PI);
    p.arms[1].lift += 0.024 * down;
    p.arms[1].forward += 0.021 * down;
    p.sword = blade(
      [0, -Math.sin(arc * deg), Math.cos(arc * deg)],
      99 * ease(6, 15, t),
    ).premultiply(turn(-18 * ease(6, 12, t)));
  }
  driveStance(from, p, t, recovery);
  const heel = ease(3, 6, t) * (1 - ease(6, 11, t));
  p.seat.y -= 0.044 * heel;
  p.seat.z -= 0.018 * heel;
  const catchWeight = Math.sin(Math.PI * ease(4, 20, recovery));
  const stand = ease(9, 24, recovery);
  p.seat.x += 0.061 * stand - 0.057 * catchWeight;
  p.seat.y += 0.101 * stand;
  p.grip.y += 0.095 * stand;
  return p;
}

export function cut(from: Pose, f: Fighter) {
  const { action, age: t, now } = f;
  if (action.kind !== 'ATTACK') return from;
  const step = action.comboStep;
  const brake = now - action.recoveryAt;
  const p = step === 1 ? first(from, t) : step === 2 ? second(from, t) : third(from, t, brake);
  const bounce = Math.max(0, Math.sin(ease(0, 9, brake) * Math.PI));
  const rise = ease(step === 3 ? 5 : 4, action.end - action.recoveryAt, brake);
  p.grip.z += bounce * (step === 2 ? -0.03 : 0.019) + rise * (step === 3 ? 0.217 : 0.045);
  p.grip.y += rise * 0.04;
  p.seat.z += rise * (step === 3 ? 0.152 : 0.023) - 0.018 * bounce;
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
