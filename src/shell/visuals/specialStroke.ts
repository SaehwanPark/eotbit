import { Euler, MathUtils, Vector3, type Group } from 'three';
import { release } from '../../domain/combat/constants';
import { contactDepth } from '../../simulation/enemyRuntime';
import type { Fighter } from '../../simulation/fighter';
import { fitGrip } from './grip';
import { Pose } from './stancePose';

const ready = { hand: new Vector3(), axis: new Vector3(), torso: new Vector3() },
  direction = new Vector3(),
  up = new Vector3(0, 1, 0);

export function freeStroke(fighter: Fighter, body: Group, blade: Group) {
  const { action, now, started } = fighter;
  if (action.kind !== 'RELEASE_MELEE' || action.target) return;
  ready.hand.copy(blade.position);
  ready.axis.copy(up).applyQuaternion(blade.quaternion);
  ready.torso.set(body.rotation.x, body.rotation.y, body.rotation.z);
  const wind = Math.min(1, Math.max(0, (now - started) / (action.activeAt - started)));
  const recovery = Math.max(0, (now - action.recoveryAt) / (action.end - action.recoveryAt));
  const settle = recovery * recovery * (3 - 2 * recovery);
  const load = wind * (1 - settle);
  const phase = Math.min(
    1,
    Math.max(0, (now - action.activeAt) / (action.recoveryAt - action.activeAt - 1)),
  );
  const sweep = 2 * phase - 1;
  const turn = release.slashHalfAngle * sweep;
  const brace = Math.sin(Math.PI * wind) * 0.062;
  body.position.y -= 0.135 * load + brace;
  body.rotation.set(
    -0.13 * load + ready.torso.x * (1 - load),
    -turn * 0.48 * load + ready.torso.y * (1 - load),
    -0.09 * turn * load + ready.torso.z * (1 - load),
    'YXZ',
  );
  blade.position.set(0.13 * turn, 1.31, -0.53 + 0.1 * Math.abs(sweep)).lerp(ready.hand, 1 - load);
  const pitch = 0.09 * sweep;
  const yaw = turn * 0.55;
  direction.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
  direction.lerp(ready.axis, 1 - load).normalize();
  blade.quaternion.setFromUnitVectors(up, direction);
  fitGrip(blade);
}

export const lockedDraw = new Pose(
  new Vector3(-0.12, 0.68, 0.09),
  -0.152,
  new Vector3(-0.16, 1.32, -0.424),
  new Vector3(-0.83, 0.08, -0.55),
  1,
  0.049,
  -0.026,
);
const cross = new Pose(
  new Vector3(-0.142, 0.105, 0.015),
  -0.145,
  new Vector3(-0.025, 1.56, -0.495),
  new Vector3(0, 0, -1),
  1,
  -0.047,
  0.065,
);
const stop = new Pose(
  new Vector3(-0.128, -0.74, -0.104),
  -0.108,
  new Vector3(0.204, 1.48, -0.39),
  new Vector3(0.89, 0.29, -0.35),
  1,
  -0.086,
  0.044,
);

// 같은 접촉 자세를 향해 들어가고 거기서 빠져나온다. 움직이는 손에서 매번 겨누면
// 코앞의 적을 지나칠 때 손목이 반대로 꺾인다. 상체는 골반 높이에서 회전한다.
const pivot = new Vector3(0, 0.89, 0);
const hand = cross.hand
  .clone()
  .sub(pivot)
  .applyEuler(new Euler().setFromVector3(cross.torso, 'YXZ'))
  .add(pivot)
  .add(cross.center);

export function lockedStroke(fighter: Fighter, root: Group, entry: Pose, rest: Pose, pose: Pose) {
  const { action, now, started, strike } = fighter;
  if (action.kind !== 'RELEASE_MELEE' || !action.target) return;
  const draw = action.activeAt - 5;
  if (now < draw) return pose.mix(entry, lockedDraw, MathUtils.smoothstep(now, started, draw));
  if (now >= action.recoveryAt)
    return pose.mix(stop, rest, MathUtils.smoothstep(now, action.recoveryAt, action.end - 1));

  // 준비 중에는 처음 고른 적의 가까운 면을 향한다. 적중 후에는 적의 이동이나 고정 변경을 따라가지 않는다.
  const target = cross.direction;
  if (strike && strike.tick >= action.activeAt) {
    target.set(strike.x, strike.y, strike.z).sub(root.position);
  } else {
    const enemy = action.target;
    target.set(enemy.x - root.position.x, 0, enemy.z - root.position.z);
    target.setLength(Math.max(0, target.length() - contactDepth));
    target.y = enemy.heightAt(now) - root.position.y;
  }
  target.applyAxisAngle(up, -root.rotation.y).sub(hand);
  // 머리 위나 등 뒤로 넘어간 적에게 팔을 꺾지 않는다.
  const forward = Math.max(0.32, -target.z);
  target
    .set(
      MathUtils.clamp(target.x, -forward * 0.54, forward * 0.54),
      MathUtils.clamp(target.y, -forward * 0.46, forward * 0.46),
      -forward,
    )
    .normalize();
  if (now < action.activeAt) {
    pose.mix(lockedDraw, cross, ((now - draw) / (action.activeAt - draw)) ** 2);
  } else {
    const swing = (now - action.activeAt) / (action.recoveryAt - action.activeAt - 1);
    pose.mix(cross, stop, 1 - (1 - swing) ** 2.6);
  }
}
