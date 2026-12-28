import type { World } from '../../../simulation/worldRuntime';
import { blade, blend, ease, foot, mix, reach, study, turn, type Pose } from './pose';
import { strideTo } from './stance';

// As the ground falls away the free knee comes up, while the trailing
// foot finishes the push. The speed of the existing flight drives the
// approach to the apex. Actual ground distance drives extension on descent.
export function flight(from: Pose, world: World, time: number) {
  const { flight, ground, fighter } = world;
  const top = ease(0.114, -0.032, flight.verticalStep);
  const approach = flight.rising ? 0 : ease(0.95, 0.024, ground - flight.floor);
  const p = study('guard');
  p.seat.set(0.041 - 0.059 * top, 0.02, 0.992 - 0.079 * top);
  p.hips.set(14 + 6 * top, 10 + 4 * top, 4 - 8 * top);
  p.ribs.set(-25 + 12 * top, 20 + 8 * top, -5 + 6 * top);
  p.look.set(-3, 12 + 9 * top, 1);
  p.grip.set(-0.285 + 0.021 * top, -0.464 + 0.031 * top, 1.253 - 0.116 * top);
  p.sword = blade([-0.65, -0.62, 0.135 - 0.614 * top]);
  p.arms = [
    reach([0.051, 0.025, [0.29, -0.89, -0.17]]),
    reach([0.031, 0.018, [-0.87, 0.01, -0.91]]),
  ];
  p.feet = [
    foot([0.149, 0.496, 0.039 + 0.18 * top, 5, 67 - 12 * top, 8]),
    foot([-0.189, 0.09 - 0.226 * top, 0.243 + 0.134 * top, -4, 48 - 21 * top, -9]),
  ];
  p.leaves = [-0.5, -3.3];
  p.draft.set(37 + 21 * top, 45, -17);
  p.power = 0.54;
  const air = blend(
    from,
    p,
    ease(-1, 8, time),
    ease(-1, 11, time),
    ease(0, 13, time),
    ease(0, 16, time),
    ease(-1, 10, time),
  );
  air.seat.z -= 0.066 * ease(-1, 1, time) * (1 - ease(1, 5, time));
  if (time < 4 && fighter.airborne) {
    const toe = Math.sin(Math.PI * ease(-1, 4, time));
    for (const shoe of air.feet) shoe.pitch += (shoe.clearance < 0.04 ? 28 : 9) * toe;
  }
  return extend(air, approach);
}

function extend(p: Pose, t: number) {
  if (t <= 0) return p;
  p.feet[0] = strideTo(p.feet[0], foot([0.221, 0.339, 0.037, 16, 26, 18]), t, 0);
  p.feet[1] = strideTo(p.feet[1], foot([-0.185, -0.277, 0, -6, 2, -13]), t, 0);
  p.seat.z = mix(p.seat.z, 0.955, t * 0.82);
  p.draft.x += 8 * t;
  return p;
}

export function plunge(from: Pose, world: World) {
  const { age: t } = world.fighter;
  const up = study('high');
  up.seat.set(0.036, 0.003, 0.961);
  up.hips.set(15, 6, 3);
  up.ribs.set(-46, 12, 6);
  up.grip.set(-0.398, -0.309, 1.657);
  up.sword = blade([-0.785, -0.486, 0.389]);
  up.feet = [foot([0.152, 0.243, 0.38, 8, 57, 13]), foot([-0.128, 0.433, 0.038, -7, 43, -6])];
  up.draft.set(58, 39, -18);
  const down = study('ground');
  down.seat.set(0.074, 0.033, 0.898);
  down.hips.set(12, 9, -3);
  down.ribs.set(-11, 38, -6);
  down.look.set(-8, 28, -3);
  down.grip.set(-0.128, -0.535, 1.087);
  down.sword = blade([-0.27, -0.74, -0.616], 68);
  down.feet = [foot([0.19, 0.401, 0.183, 10, 55, 14]), foot([-0.201, -0.117, 0.35, -8, 31, -14])];
  down.arms = [
    reach([0.064, 0.039, [0.381, -0.81, -0.53]]),
    reach([0.059, 0.018, [-1, -0.62, -0.69]]),
  ];
  down.leaves = [0, -3];
  down.draft.set(63, 31, -11);

  const lifted = blend(
    from,
    up,
    ease(-0.45, 3, t),
    ease(0, 3.7, t),
    ease(0.17, 4, t),
    ease(0.28, 4.28, t),
    ease(0, 6, t),
  );
  const swing = ease(3, 10, t),
    bladeTime = ease(3.4, 10.5, t);
  const p = blend(
    lifted,
    down,
    ease(2.4, 8, t),
    ease(3, 8.6, t),
    swing,
    bladeTime,
    ease(4, 11, t),
    ease(4, 13, t),
  );
  p.grip.y -= 0.112 * Math.sin(swing * Math.PI);
  p.grip.z += 0.041 * Math.sin(swing * Math.PI);
  const free = ease(11, 25, t);
  p.grip.x -= 0.119 * free;
  p.grip.y += 0.069 * free;
  p.ribs.x -= 13 * free;
  p.sword.premultiply(turn(-26 * free, -3 * free));
  p.power = 1 - 0.38 * free;
  p.length = mix(from.length, 1, ease(0, 5, t));
  const approach = world.flight.rising ? 0 : ease(1.04, 0.06, world.ground - world.flight.floor);
  return extend(p, approach);
}

// The boot that meets the floor first accepts the fall. If landing
// cancelled a plunge before its first active tick, the hilt recoils to the
// right shoulder. There is no completion stroke on this path.
export function land(p: Pose, from: Pose, world: World, age: number) {
  const { fighter, tick } = world;
  const recoil = tick - fighter.interruptedPlungeAt;
  const spent = fighter.recoveringLanding;
  const arrest = ease(-1.8, 3, age) * (1 - ease(3, spent ? 12 : 9, age));
  if (!world.moving || spent) {
    p.feet[1] = strideTo(from.feet[1], foot([-0.185, -0.277, 0, -6, 2, -13]), ease(-1, 0, age), 0);
    p.feet[0] = strideTo(from.feet[0], foot([0.221, 0.339, 0, 16, 20, 18]), ease(-1, 2, age), 0);
    if (age >= 4) p.feet[0] = strideTo(p.feet[0], study('guard').feet[0], (age - 4) / 6, 0.062);
    if (age >= 10) p.feet[1] = strideTo(p.feet[1], study('guard').feet[1], (age - 10) / 6, 0.059);
  }
  const chest = ease(-0.7, 4.6, age) * (1 - ease(4.6, spent ? 14 : 11, age));
  const steel = ease(-0.2, 6, age) * (1 - ease(6, spent ? 15 : 12, age));
  // The right boot arrests the fall first. Keep weight over it until
  // the rear foot has caught up, then let the weapon settle last.
  p.seat.x -= 0.064 * arrest;
  p.seat.y -= 0.066 * arrest;
  p.seat.z -= (spent ? 0.179 : 0.142) * arrest;
  p.hips.z += 4 * arrest;
  p.ribs.y += (spent ? 13 : 10) * chest;
  p.look.y += 6 * chest;
  p.grip.z -= (spent ? 0.17 : 0.139) * chest;
  p.grip.y -= 0.071 * chest;
  p.sword.premultiply(turn(0, 8.5 * steel, -4 * steel));
  if (recoil >= 0 && recoil <= 12) {
    const catchUp = ease(-1, 4, recoil) * (1 - ease(5, 12, recoil));
    p.ribs.x -= 6 * catchUp;
    p.grip.lerp(study('sprint').grip, catchUp * 0.81);
    p.sword.slerp(blade([-0.436, -0.398, 0.807]), catchUp);
    p.draft.x += 17 * catchUp;
  }
}
