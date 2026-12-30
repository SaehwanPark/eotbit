import type { Object3D } from 'three';
import type { FieldEnemy } from '../../../simulation/field/fieldEnemy';
import type { droneAim } from '../droneAim';
import type { Skin } from './skin';
import { limb, ramp, sides, turn } from './joints';

export type Aim = ReturnType<ReturnType<typeof droneAim>['sample']>;

const charges = new WeakMap<
  Skin,
  { last: number; warning: number; yaw: number; tracking: number; fold: number }
>();

// Simulation advances in (sin θ, -cos θ). The rig looks down local +Z.
// Keep the committed bearing while the pilot crosses the line of attack.
function bearing(body: Skin, e: FieldEnemy, pose: Object3D, tick: number, active: boolean) {
  const age = tick - e.warningAt;
  const angles = pose.rotation;
  if (active) {
    const yaw = Math.atan2(Math.sin(e.angle), -Math.cos(e.angle));
    const level = 1 - ramp(age, 0, 10);
    body.root.rotation.set(angles.x * level, yaw, angles.z * level, 'YXZ');
    const fold = ramp(age, 0, 30);
    charges.set(body, { last: tick, warning: e.warningAt, yaw, tracking: yaw, fold });
    return fold;
  }
  const held = charges.get(body);
  if (!held) return 0;
  const elapsed = tick - held.last;
  if (held.warning !== e.warningAt || elapsed < 0 || elapsed >= 12) {
    charges.delete(body);
    return 0;
  }
  // Unwrap the tracking bearing even if a missed rush passed the player.
  const delta = angles.y - held.tracking;
  held.tracking += Math.atan2(Math.sin(delta), Math.cos(delta));
  const follow = ramp(elapsed, 0, 12);
  body.root.rotation.set(
    angles.x * follow,
    held.yaw + (held.tracking - held.yaw) * follow,
    angles.z * follow,
    'YXZ',
  );
  return held.fold * (1 - ramp(elapsed, 0, 9));
}

// The aiming origin and the hover frame come from the same cue used
// by targeting and by the outgoing projectiles. Only the shutters and
// the optical carriage react to the trigger.
export function iris(body: Skin, e: FieldEnemy, pose: Object3D, a: Aim, tick: number) {
  const { j, root, light } = body;
  root.visible = true;
  root.position.copy(pose.position);
  root.quaternion.copy(pose.quaternion);
  root.scale.copy(pose.scale);
  const hit = 1 - ramp(tick - e.lastHit, 0, 10);
  const ram = e.mode === 'warning' || e.mode === 'rush';
  const slip = ram ? ramp(tick - e.warningAt, 0, 34) : 0;
  const lancer = e.spawn.role === 'ram';
  const fold = lancer ? bearing(body, e, pose, tick, ram) : slip;
  const focused = Math.max(a.focus, slip);
  const breathe = Math.sin(0.049 * tick + e.id) * (1 - focused);
  j.set('Orb', turn());
  const optic = j.rest('Optic');
  optic.z += 0.014 * a.focus - 0.034 * a.recoil;
  j.set('Optic', turn(), optic);
  j.follow('Crown', turn(0, 0, 0.003 * tick + 0.074 * focused));
  for (const s of sides) {
    const turnIn =
      0.047 * breathe + 0.228 * a.focus + (lancer ? 0.51 : 0.314) * fold - 0.139 * a.recoil;
    j.follow(
      limb('Vane', s),
      turn(-s * turnIn, -0.097 * a.focus, s * (0.135 * a.focus + 0.025 * breathe)),
    );
    j.follow(
      limb('Fin', s),
      turn(-s * turnIn, 0.097 * a.focus, -s * (0.127 * a.focus + 0.03 * breathe)),
    );
    j.follow(limb('Horn', s), turn(-s * fold * 0.141, (lancer ? 0.52 : 0.213) * fold));
    j.follow(
      limb('Watch', s),
      turn(s * 0.217 * a.recoil, 0, s * (0.091 * breathe + 0.241 * focused)),
    );
  }
  light(tick, hit, focused, a.color);
}
