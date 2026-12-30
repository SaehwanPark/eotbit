import type { Beam } from '../../../simulation/beamRegistry';
import type { Fighter } from '../../../simulation/fighter';
import { blade, ease, reach, turn, type Pose } from './pose';

// Pommel to the right of the breastbone, edge crossing the centre line.
// Both hands keep their positions along the grip, including under pressure.
export function bar(p: Pose, walking: boolean, compact = false) {
  if (!walking) {
    p.seat.set(-0.037, -0.031, 0.91);
    p.hips.set(-8, 6, 1);
    p.feet = [
      { x: 0.285, y: 0.308, clearance: 0, yaw: 23, aim: 25, pitch: 0 },
      { x: -0.265, y: -0.274, clearance: 0, yaw: -10, aim: -17, pitch: 0 },
    ];
    p.leaves = [-1, -0.5];
  }
  const yaw = walking ? p.hips.x : 0;
  const dip = p.seat.z - 0.91;
  p.ribs.set(-26 - 0.56 * yaw, 16 + dip * 28, 2);
  p.look.set(-3 - 0.11 * yaw, 5, 0);
  p.grip.set(-0.331 + yaw * 0.002, -0.498, 1.561 + dip * 0.83);
  p.sword = blade([0.78, -0.33, 0.532], 52).premultiply(turn(-yaw * 0.28, dip * 19));
  if (compact && !walking) {
    // Keep the pommel on the right and the blade across the centre
    // line for the normal low-carry exit, with more reach forward.
    p.grip.set(-0.34, -0.49, 1.525);
    p.sword = blade([0.66, -0.53, 0.54], 52);
  }
  p.arms = [
    reach([0.076, 0.052, [0.54, -0.3, -0.88]]),
    reach([0.05, 0.023, [-0.84, -0.388, 0.597]]),
  ];
  p.length = 1;
  p.power = 0.83;
}

function blow(t: number, rise: number, end: number) {
  return ease(-0.8, rise, t) * (1 - ease(rise, end, t));
}

const parry = { dip: 0.036, tilt: 7, look: 3, give: 0.056, pitch: 11 };

export function unloadParry(p: Pose, f: Fighter) {
  const prior = blow(f.now - f.parriedAt - 1, 3, 19);
  if (!prior) return;
  p.seat.z += parry.dip * prior;
  p.ribs.y += parry.tilt * prior;
  p.look.y += parry.look * prior;
  p.grip.y -= parry.give * prior;
  p.grip.z += parry.dip * prior;
  p.sword.premultiply(turn(0, -parry.pitch * prior));
}

const absorption = { dip: 0.023, give: 0.064, tilt: 7, bank: 7 };

// The outgoing guard already contains the previous sample. Remove it
// before rotating the key so Pressure can play the original envelope once.
export function unloadGuard(p: Pose, f: Fighter) {
  if (f.lastDefense !== 'ABSORB' || f.now <= f.defenseAt) return;
  const prior = blow(f.now - f.defenseAt - 1, 2, 12);
  if (!prior) return;
  p.seat.z += absorption.dip * prior;
  p.ribs.y += absorption.tilt * prior;
  p.grip.y -= absorption.give * prior;
  p.grip.z += absorption.dip * prior;
  p.sword.premultiply(turn(0, 0, -absorption.bank * prior));
}

export type Round = { tick: number; side: number; front: number };

// A sphere skimming the chest can be travelling almost straight ahead.
// Its point of entry determines which shoulder yields. Let the clavicle
// give first, then the ribs, the carried steel and finally the loaded knee.
function recoil(p: Pose, { side, front }: Round, age: number, gain = 1) {
  const shoulder = gain * blow(age, 2, 11);
  const twist = gain * blow(age, 4, 15);
  const weight = gain * blow(age, 6, 16);
  const hand = gain * blow(age, 5, 14);
  const edge = gain * blow(age, 6, 13);
  const right = Math.max(0, side);
  const left = Math.max(0, -side);
  p.arms[1].forward -= 0.115 * right * shoulder;
  p.arms[0].forward -= 0.115 * left * shoulder;
  p.arms[1].lift -= 0.066 * right * shoulder;
  p.arms[0].lift -= 0.066 * left * shoulder;
  p.ribs.x -= 32 * side * twist;
  p.ribs.y -= 18 * front * twist;
  p.ribs.z += 22 * side * twist;
  p.look.z += 10 * side * weight;
  p.look.y -= 7 * front * hand;
  p.hips.x -= 8 * side * weight;
  p.seat.x += 0.067 * side * weight;
  p.seat.y += 0.054 * front * weight;
  p.seat.z -= 0.094 * weight;
  p.grip.y += 0.144 * front * hand;
  p.grip.z -= 0.159 * hand;
  p.grip.x -= 0.105 * side * hand;
  // The point falls forward between the two drones. Fanning it out
  // sideways would sweep the right-hand muzzle as the hand drops.
  p.sword.premultiply(turn(-5 * side * edge, 17 * front * edge, -7 * side * edge));
}

// Beam contact is a maintained load. Only an actual entry or change of
// defense produces a shock. Repeated damage ticks must not pump the torso.
export class Pressure {
  private weight = 0;
  private activeRound: Round | undefined;
  private outgoing: Round | undefined;
  private yieldGrip = 0;

  apply(p: Pose, f: Fighter, face: number, beams: readonly Beam[], keyTick: number, round?: Round) {
    const { now, reaction, lastDefense, defenseAt } = f;
    const breach = beams.some((b) => b.active && b.contact === 'PIERCE');
    const driven = beams.some(
      (b) => b.active && (b.contact === 'HIT' || b.contact === 'GUARD_BREAK'),
    );
    const load = breach ? 1.21 : driven ? 0.637 : beams.some((b) => b.active && b.blocked) ? 1 : 0;
    this.weight += (load - this.weight) * (load ? 0.22 : 0.145);
    this.yieldGrip += ((driven ? 1 : 0) - this.yieldGrip) * (driven ? 0.237 : 0.203);
    const press = this.weight;
    const absorb =
      lastDefense === 'ABSORB' || lastDefense === 'PERFECT_ABSORB'
        ? blow(now - defenseAt, 2, 12)
        : 0;
    const beat = blow(now - f.parriedAt, 3, 19);
    const ring = blow(now - f.perfectBeamAt, 3, 17);
    const t = reaction ? now - reaction.tick : Infinity;
    const blocked = reaction?.kind === 'BLOCK';
    const pierced = reaction?.kind === 'PIERCE';
    // A new key already starts from the displaced pose. Applying the same
    // impulse again on entry to guard would kick the shoulders twice.
    if (round !== this.activeRound) {
      this.outgoing = this.activeRound;
      this.activeRound = round;
    }
    if (round && round.tick >= keyTick && t < 16) {
      // Keep the previous recovery on the same locomotion key. The next
      // shoulder yields immediately, while the old load drains by rib peak.
      const prior = this.outgoing;
      if (prior && prior.tick >= keyTick && now - prior.tick < 16 && t < 4)
        recoil(p, prior, now - prior.tick, 1 - ease(0, 4, t));
      recoil(p, round, t);
    }
    const shock = round
      ? 0
      : blow(t, blocked ? 3 : 4, blocked ? 17 : 24) * (blocked ? 0.68 : pierced ? 1.22 : 1);
    const bearing = (reaction?.angle ?? face) - face;
    const side = Math.sin(bearing) * shock,
      back = Math.cos(bearing) * shock;
    const bend = press * 0.079 + shock * 0.042 + parry.dip * beat + absorption.dip * absorb;
    p.seat.z -= bend;
    p.seat.y += back * 0.057 + press * 0.044;
    p.seat.x += side * 0.053;
    p.hips.x += 5 * side + 3 * press;
    p.ribs.x += side * 14 - 3.8 * press + 5 * ring;
    p.ribs.y += 5 * press - 13 * back - absorption.tilt * absorb - parry.tilt * beat;
    p.ribs.z += side * 12 - 2.2 * press;
    p.look.y += -10 * back - parry.look * beat + 2 * press;
    p.look.z += side * 7;
    p.grip.x += side * 0.078 + press * 0.026;
    p.grip.y += back * 0.104 + absorb * absorption.give + press * 0.04 + beat * parry.give;
    p.grip.z -= bend - shock * 0.062 - ring * 0.038;
    p.sword.premultiply(
      turn(
        -side * 8 + press * 4,
        -back * 9 + beat * parry.pitch,
        press * 3 + absorb * absorption.bank + back * 6,
      ),
    );
    // An unguarded chest impact opens the line to the breastplate.
    // The hands yield into low guard while the planted feet take the load.
    if (!f.airborne && f.action.kind === 'LOCOMOTION' && this.yieldGrip > 0.001) {
      const fall = this.yieldGrip;
      p.ribs.x += fall * 11;
      p.ribs.y -= fall * 6.4;
      p.look.y -= fall * 5.1;
      p.grip.y -= fall * 0.087;
      p.grip.z -= fall * 0.124;
      p.grip.x += fall * 0.082;
      p.sword.slerp(blade([-0.471, -0.779, -0.438], -4), fall * 0.929);
      p.arms[0].pole.z -= fall * 0.46;
      p.arms[1].pole.z -= fall * 0.37;
    }
  }
}

export function reignite(p: Pose, f: Fighter) {
  const age = f.now - f.lastSwitch;
  const rhythm = f.lastSwitch === f.lastRhythm;
  if (f.action.kind === 'GUARD') p.length = 1;
  else p.length *= 0.16 + 0.84 * ease(0, rhythm ? 3 : 4, age);
  const check = blow(age, 2, 10);
  p.power += 0.34 * check;
  p.grip.y += 0.034 * check;
  p.grip.z += 0.024 * check;
  p.sword.multiply(turn((rhythm ? 24 : 13) * check));
}
