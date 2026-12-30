import type { World } from '../../../simulation/worldRuntime';
import { blade, blend, ease, foot, mix, reach, study, turn, type Pose } from './pose';
import { strideTo, supportOf } from './stance';

// As the ground falls away the free knee comes up, while the trailing
// foot finishes the push. The speed of the existing flight drives the
// approach to the apex. Actual ground distance drives extension on descent.
export function flight(from: Pose, world: World, time: number, forwardJump = false) {
  const { flight, ground, fighter } = world;
  const top = ease(0.114, -0.032, flight.verticalStep);
  const approach = flight.rising ? 0 : ease(0.95, 0.024, ground - flight.floor);
  const p = study('guard');
  p.seat.set(0.044 - 0.072 * top, 0.026, 1.008 - 0.11 * top);
  p.hips.set(13 + 9 * top, 9 + 6 * top, 5 - 10 * top);
  p.ribs.set(-29 + 10 * top, 17 + 9 * top, -6 + 6 * top);
  p.look.set(-3, 10 + 8 * top, 1);
  // Carry the blade above the right shoulder into the apex. It is
  // already on the way to high guard if the player chooses to cut.
  p.grip.set(-0.327, -0.457 + 0.054 * top, 1.363 + 0.077 * top);
  p.sword = blade([-0.59, -0.42 - 0.12 * top, 0.67 - 0.19 * top]);
  p.arms = [
    reach([0.051, 0.025, [0.29, -0.89, -0.17]]),
    reach([0.031, 0.018, [-0.87, 0.01, -0.91]]),
  ];
  p.feet = [
    foot([0.18, 0.47, 0.04 + 0.132 * top, 7, 67 - 12 * top, 11]),
    foot([-0.204, 0.032 - 0.232 * top, 0.245 + 0.16 * top, -4, 48 - 21 * top, -11]),
  ];
  p.leaves = [-0.5, -3.3];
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
  if (time < 6 && fighter.airborne && flight.rising) {
    const support = supportOf(from);
    const shoe = air.feet[support]!;
    const push = 1 - ease(0, 6, time);
    // The simulation rises immediately. Let the loaded ankle finish
    // extending against the departing ground before it joins the tuck.
    const planted = 1 - ease(0, 0.13, from.feet[support]!.clearance);
    air.seat.z -= 0.088 * push;
    shoe.pitch = mix(shoe.pitch, 52, planted * push);
    shoe.clearance -= Math.min(0.119, Math.max(0, ground - flight.floor)) * planted * push;
  }
  const gap = ground - flight.floor;
  if (forwardJump && !flight.rising && fighter.action.kind === 'LOCOMOTION') {
    // Let the shin swing out before the pelvis follows it. The boot
    // stays tucked well clear of the floor until the usual final reach.
    const fall = -flight.verticalStep;
    const lead = ease(0.021, 0.103, fall);
    const hips = ease(0.033, 0.106, fall);
    const chest = ease(0.042, 0.107, fall);
    const steel = ease(0.049, 0.109, fall);
    // Spend the lead during the first part of the ordinary reach. At
    // handover both the offset and its derivative vanish. Keep the
    // steepest decay below one so the reach parameter stays monotone.
    const remaining = Math.max(0, 1 - approach / 0.27) ** 1.3;
    const gather = ease(0.65, 1.27, gap);
    air.feet[1].y -= 0.052 * lead * gather;
    air.hips.x -= 11 * hips * gather;
    air.ribs.x += 13 * chest * gather;
    return extend(
      air,
      approach,
      approach + 0.205 * lead * remaining,
      approach + 0.18 * hips * remaining,
      approach + 0.2 * steel * remaining,
    );
  }
  return extend(air, approach);
}

function extend(p: Pose, t: number, knee = t, hips = t, steel = t) {
  if (t <= 0 && knee <= 0) return p;
  p.feet[0] = strideTo(p.feet[0], foot([0.221, 0.339, 0.037, 16, 26, 18]), t, 0);
  p.feet[1] = strideTo(p.feet[1], foot([-0.185, -0.277, 0, -6, 2, -13]), knee, 0);
  p.seat.z = mix(p.seat.z, 0.955, hips * 0.82);
  p.seat.x = mix(p.seat.x, -0.064, hips);
  p.grip.z -= 0.1 * steel;
  p.sword.premultiply(turn(0, 19 * steel));
  return p;
}

export function plunge(from: Pose, world: World, air: Pose) {
  const { age: t } = world.fighter;
  const up = study('high');
  up.seat.copy(air.seat);
  up.hips.copy(air.hips);
  up.ribs.set(-42, 12, 6);
  up.grip.set(-0.37, -0.322, 1.62);
  up.sword = blade([-0.624, -0.32, 0.713]);
  const down = study('ground');
  down.seat.copy(air.seat);
  down.hips.set(4, 12, -3);
  down.ribs.set(-11, 38, -6);
  down.look.set(-8, 28, -3);
  down.grip.set(-0.128, -0.535, 1.087);
  down.sword = blade([-0.27, -0.74, -0.616], 68);
  down.arms = [
    reach([0.064, 0.039, [0.381, -0.81, -0.53]]),
    reach([0.059, 0.018, [-1, -0.62, -0.69]]),
  ];
  down.leaves = [0, -3];

  const lifted = blend(
    from,
    up,
    ease(0, 2, t),
    ease(0, 3.4, t),
    ease(0.17, 4, t),
    ease(0.28, 4.6, t),
  );
  const swing = ease(2.85, 10.8, t),
    bladeTime = ease(3.66, 11.6, t);
  const p = blend(lifted, down, ease(2.4, 8, t), ease(3, 8.6, t), swing, bladeTime, ease(4, 11, t));
  p.grip.y -= 0.112 * Math.sin(swing * Math.PI);
  p.grip.z += 0.041 * Math.sin(swing * Math.PI);
  const free = ease(11, 25, t);
  p.grip.x -= 0.119 * free;
  p.grip.y += 0.069 * free;
  p.ribs.x -= 13 * free;
  p.sword.premultiply(turn(-26 * free, -3 * free));
  p.power = 1 - 0.38 * free;
  p.length = mix(from.length, 1, ease(0, 5, t));
  p.feet = air.feet;
  p.leaves = air.leaves;
  p.seat.copy(air.seat);
  p.seat.y -= 0.052 * swing;
  return p;
}

// The boot that meets the floor first accepts the fall. If landing
// cancelled a plunge before its first active tick, the hilt recoils to the
// right shoulder. There is no completion stroke on this path.
export function land(p: Pose, from: Pose, world: World, age: number) {
  const { fighter, tick } = world;
  const recoil = tick - fighter.interruptedPlungeAt;
  const spent = fighter.recoveringLanding;
  const arrest = ease(-1.8, 3, age) * (1 - ease(3, spent ? 12 : 9, age));
  if (age === 0 || !world.moving || spent) {
    p.feet[1] = foot([-0.185, -0.277, 0, -6, 2, -13]);
    p.feet[0] = strideTo(from.feet[0], foot([0.221, 0.339, 0, 16, 20, 18]), ease(-1, 2, age), 0);
    if (age >= 4) p.feet[0] = strideTo(p.feet[0], study('guard').feet[0], (age - 4) / 6, 0.062);
    if (age >= 10) p.feet[1] = strideTo(p.feet[1], study('guard').feet[1], (age - 10) / 6, 0.059);
  }
  const chest = ease(-0.7, 4.6, age) * (1 - ease(4.6, spent ? 14 : 11, age));
  const steel = ease(-0.2, 6, age) * (1 - ease(6, spent ? 15 : 12, age));
  // The right boot arrests the fall first. Keep weight over it until
  // the rear foot has caught up, then let the weapon settle last.
  p.seat.x -= 0.053 * arrest;
  p.seat.y -= 0.074 * arrest;
  p.seat.z -= (spent ? 0.179 : 0.142) * arrest;
  p.hips.z += 4 * arrest;
  p.ribs.y += (spent ? 13 : 10) * chest;
  p.look.y += 6 * chest;
  p.grip.z -= (spent ? 0.183 : 0.156) * steel;
  p.grip.y -= 0.079 * steel;
  p.sword.premultiply(turn(0, 8.5 * steel, -4 * steel));
  if (recoil >= 0 && recoil <= 12) {
    const catchUp = ease(-1, 4, recoil) * (1 - ease(5, 12, recoil));
    p.ribs.x -= 6 * catchUp;
    p.grip.lerp(study('sprint').grip, catchUp * 0.81);
    p.sword.slerp(blade([-0.436, -0.398, 0.807]), catchUp);
  }
}
