import { Quaternion, Vector3, type Group } from 'three';
import { lightAttack, release } from '../../domain/combat/constants';
import type { Fighter } from '../../simulation/fighter';
import { fitGrip } from './grip';

type Swing = Extract<Fighter['action'], { kind: 'ATTACK' | 'RELEASE_MELEE' }>;

const ready = { hand: new Vector3(), axis: new Vector3(), torso: new Vector3() },
  direction = new Vector3(),
  inverse = new Quaternion(),
  aim = new Quaternion(),
  up = new Vector3(0, 1, 0);

function stroke(
  action: Swing,
  now: number,
  started: number,
  height: number,
  body: Group,
  blade: Group,
  target: Vector3,
  contactTick: number,
) {
  const heavy = action.kind === 'RELEASE_MELEE';
  const downward = !heavy && (action.aerial || action.comboStep === 3);
  const rising = !heavy && !action.aerial && action.comboStep === 2;
  const wind = Math.min(1, Math.max(0, (now - started) / (action.activeAt - started)));
  const recovery = Math.max(0, (now - action.recoveryAt) / (action.end - action.recoveryAt));
  const settle = recovery * recovery * (3 - 2 * recovery);
  const load = wind * (1 - settle);
  const phase = Math.min(
    1,
    Math.max(0, (now - action.activeAt) / (action.recoveryAt - action.activeAt - 1)),
  );
  const arc = heavy ? release.slashHalfAngle : (lightAttack.arcDegrees * Math.PI) / 360;
  const sweep = (rising || heavy ? -1 : 1) * (1 - 2 * phase);
  const turn = downward ? 0.12 * sweep : arc * sweep;
  const brace = Math.sin(Math.PI * wind) * 0.062;
  body.position.y = height - (heavy ? 0.135 : 0.07) * load - brace;
  body.rotation.set(
    -(downward ? 0.05 + phase * 0.34 : 0.13) * load + ready.torso.x * (1 - load),
    -turn * 0.48 * load + ready.torso.y * (1 - load),
    -0.09 * turn * load + ready.torso.z * (1 - load),
    'YXZ',
  );
  const lift = downward ? 0.47 - 0.65 * phase : heavy ? 0.06 : 0.19 * sweep;
  blade.position
    .set(0.13 * turn, 1.25 + lift, -0.53 + 0.1 * Math.abs(sweep))
    .lerp(ready.hand, 1 - load);
  const pitch = downward ? 1.36 - 1.95 * phase : heavy ? 0.09 * sweep : 0.54 * sweep + 0.08;
  const yaw = turn * 0.55;
  direction.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
  direction.lerp(ready.axis, 1 - load).normalize();
  blade.quaternion.setFromUnitVectors(up, direction);
  fitGrip(blade);
  const contact = Math.max(0, 1 - Math.abs(now - contactTick) / 2.4);
  if (contact > 0) {
    inverse.copy(body.quaternion).invert();
    direction.copy(target);
    direction.y -= body.position.y + 0.89;
    direction.applyQuaternion(inverse);
    direction.y += 0.89;
    direction.sub(blade.position).normalize();
    blade.quaternion.slerp(aim.setFromUnitVectors(up, direction), contact);
    fitGrip(blade);
  }
}

export function specialStroke(fighter: Fighter, root: Group, body: Group, blade: Group) {
  const { action, now, started, strike } = fighter;
  if (action.kind !== 'ATTACK' && action.kind !== 'RELEASE_MELEE') return;
  if (action.kind === 'ATTACK' && !action.aerial && action.comboStep === 1) return;
  ready.hand.copy(blade.position);
  ready.axis.copy(up).applyQuaternion(blade.quaternion);
  ready.torso.set(body.rotation.x, body.rotation.y, body.rotation.z);
  const contactTick = strike && strike.tick >= started ? strike.tick : -Infinity;
  if (strike)
    target
      .set(strike.x, strike.y, strike.z)
      .sub(root.position)
      .applyAxisAngle(up, -root.rotation.y);
  stroke(action, now, started, body.position.y, body, blade, target, contactTick);
}

const target = new Vector3();
