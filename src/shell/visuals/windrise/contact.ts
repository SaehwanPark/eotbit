import { Quaternion, Vector3 } from 'three';
import { withinSwing } from '../../../simulation/collisionSweep';
import { contactDepth, type Enemy } from '../../../simulation/enemyRuntime';
import type { World } from '../../../simulation/worldRuntime';
import { local, point } from './heading';
import { rest } from './fitData';
import { deg, ease, mix, travel, Z, type Pose } from './pose';

function redirect(p: Pose, target: Vector3, weight: number) {
  const axis = travel(Z, p.sword);
  if (target.lengthSq() < 1e-6 || weight <= 0) return;
  const arc = new Quaternion().setFromUnitVectors(axis, target.normalize());
  p.sword.premultiply(new Quaternion().slerp(arc, weight));
}

// Keep in-range contacts first. Only an aerial wind-up may also anticipate
// a closing surface, using the last two drawings without reserving a hit.
function prepare(world: World, previous?: Map<Enemy, number>) {
  const { action, now } = world.fighter;
  if (action.kind !== 'ATTACK' || now >= action.activeAt || action.activeAt - now > 3) return;
  for (const enemy of world.enemies) {
    const dx = enemy.x - world.x,
      dz = enemy.z - world.z;
    if (
      enemy.hp <= 0 ||
      enemy.lift > 1.5 ||
      Math.abs(enemy.ground + enemy.lift - world.ground) > 1.8
    )
      continue;
    let reach = world.tuning.reach;
    if (previous) {
      const distance = Math.hypot(dx, dz);
      const closing = (previous.get(enemy) ?? distance) - distance;
      reach += Math.max(0, closing) * (action.activeAt - now);
    }
    if (!withinSwing(dx, dz, world.facing, reach)) continue;
    if (world.field && !world.field.traversal.clear(world, enemy)) continue;
    const inward = contactDepth / Math.max(0.001, Math.hypot(dx, dz));
    return {
      x: enemy.x - inward * dx,
      z: enemy.z - inward * dz,
      y: enemy.heightAt(now),
      tick: action.activeAt,
    };
  }
  return undefined;
}

// Resistance starts after impact. Leave the contact tick to meet() and
// clearGround(), including their limits on near or off-axis targets.
// Air cuts have no floor to push on.
export function receiveStrike(p: Pose, world: World) {
  const { action, now } = world.fighter;
  if (action.kind !== 'ATTACK' || action.firstHit === null) return;
  const t = now - action.firstHit;
  const yieldAt = (peak: number) => ease(0, peak, t) * (1 - ease(peak, 10, t));
  const elbow = yieldAt(2);
  const chest = yieldAt(4);
  p.grip.y += 0.075 * elbow;
  p.grip.z += (action.comboStep === 2 ? -0.036 : 0.054) * elbow;
  p.arms[1].pole.x -= 0.21 * elbow;
  p.arms[0].pole.x += 0.16 * elbow;
  p.ribs.y -= 6 * chest;
  p.ribs.x += (action.comboStep === 2 ? 8 : -6) * chest;
  if (!action.aerial) {
    const leg = yieldAt(5);
    p.seat.y += 0.041 * leg;
    p.seat.z -= 0.034 * leg;
  }
}

// First contact is a point on the victim's surface recorded before knockback.
// Correct the blade about its grip. An off-axis target in the wide discharge
// cone must not drag the entire fighter sideways.
export function meet(p: Pose, world: World, face: number, previous?: Map<Enemy, number>) {
  const { started, action, now } = world.fighter;
  if (action.kind !== 'ATTACK' && action.kind !== 'RELEASE_MELEE') return;
  const strike =
    now < action.activeAt
      ? (prepare(world) ?? (previous && prepare(world, previous)))
      : world.fighter.strike;
  if (!strike || strike.tick < started || now - strike.tick >= 4) return;
  const target = local(face, strike.x - world.x, strike.z - world.z, strike.y - world.ground).sub(
    p.grip,
  );
  const error = travel(Z, p.sword).angleTo(target);
  const plunge = action.kind === 'ATTACK' && action.aerial;
  const age = now - strike.tick,
    vertical = action.kind === 'ATTACK' && action.comboStep === 3;
  const max = (vertical ? 56 : 52) * deg;
  const amount = plunge ? 1 : Math.min(1, max / Math.max(0.00001, error));
  const arc =
    age < 0 ? (vertical ? ease(-5, 0, age) : ease(-3.5, 0, age) * 0.79) : 1 - ease(0, 4, age);
  if (vertical && age > 0) {
    const height = strike.y - world.ground - 1.61;
    target.z = Math.min(height - 0.093 * age, target.z);
  }
  redirect(p, target, amount * arc);
}

function floorGap(world: World, face: number, p: Pose) {
  const tip = travel(Z, p.sword)
    .multiplyScalar(rest.mouth + rest.length * p.length)
    .add(p.grip);
  const at = point(world, face, tip);
  const surface = world.field?.traversal.surface(world, at, world) ?? 0;
  if (!Number.isFinite(surface) || Math.abs(surface - world.ground) > 0.95) return Infinity;
  return at.y - surface;
}

// On a slope the point beneath the tip moves with the corrected inclination.
// Query the same traversable surface as the actor, including gaps.
export function clearGround(p: Pose, world: World, face: number) {
  const { action, airborne, now } = world.fighter;
  if (airborne || travel(Z, p.sword).z > -0.17) return;
  const chop =
    action.kind === 'ATTACK' && action.comboStep === 3 && !action.aerial && now >= action.activeAt;
  const brake = chop
    ? ease(-2, 0, now - action.recoveryAt) * (1 - ease(2, 9, now - action.recoveryAt))
    : 0;
  const length = rest.mouth + rest.length * p.length;
  const desired = chop ? 0.075 : 0.034;
  for (let i = 0; i < 4; i++) {
    const gap = floorGap(world, face, p);
    if (!Number.isFinite(gap)) return;
    const amount = gap > desired ? brake : 1;
    if (amount === 0 || Math.abs(gap - desired) < 0.0005) return;
    const axis = travel(Z, p.sword);
    const up = Math.min(
      0.4,
      Math.max(-0.94, mix(axis.z, axis.z + (desired - gap) / length, amount)),
    );
    axis.z = 0;
    axis.setLength(Math.sqrt(1 - up * up));
    axis.z = up;
    redirect(p, axis, 1);
    if (amount < 1) return;
  }
}

export function cooling(p: Pose, world: World, face: number) {
  const { action, now, airborne } = world.fighter;
  return (
    action.kind === 'ATTACK' &&
    action.comboStep === 3 &&
    !airborne &&
    !action.aerial &&
    action.firstHit === null &&
    now === action.recoveryAt &&
    Math.abs(floorGap(world, face, p)) <= 0.15
  );
}
