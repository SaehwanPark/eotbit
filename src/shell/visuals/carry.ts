import { MathUtils, Quaternion, Vector3, type Group } from 'three';
import type { World } from '../../simulation/worldRuntime';

const up = new Vector3(0, 1, 0);
const direction = new Vector3();
const inverse = new Quaternion();

// 검의 기울기는 골반을 기준으로 잡는다. 어깨의 보폭과 경사로 검 끝이 투구 뒤로 넘어가지 않는다.
export function carry(world: World, body: Group, blade: Group, crouch: number) {
  const { gait, fighter } = world;
  const { lockedPose, swing, weight, run, tuck, transfer } = gait;
  const moving = MathUtils.smoothstep(weight, 0, 1);
  const sprint = MathUtils.smoothstep(run, 0, 1);
  const stop =
    fighter.action.kind === 'LOCOMOTION' && world.tick - gait.brakedAt < 8
      ? gait.brake * (1 - weight)
      : 0;
  const lift = Math.min(1 - 0.22 * stop, moving * 0.56 + sprint * 0.44 + 0.6 * stop);
  const aim = lockedPose * (1 - 0.89 * lift);
  const trailing = weight * Math.cos((gait.phase - 0.115) * 2 * Math.PI);
  body.rotation.y -= 0.29 - 0.2 * aim + 0.1 * sprint + 0.2 * crouch;
  if (fighter.action.kind === 'LOCOMOTION' && !fighter.airborne && run > 0) {
    // YXZ 회전에서 검 쪽으로 열린 어깨가 전경사까지 옆으로 돌리지 않게 한다.
    const { x: pitch, y: yaw, z: roll } = body.rotation;
    const sin = Math.sin(yaw),
      cos = Math.cos(yaw);
    const blend = sprint * (1 - gait.guardPose);
    body.rotation.x = MathUtils.lerp(pitch, cos * pitch - sin * roll, blend);
    body.rotation.z = MathUtils.lerp(roll, sin * pitch + cos * roll, blend);
  }
  blade.position.set(
    0.24 + 0.05 * lift - 0.11 * aim - 0.13 * stop + 0.038 * trailing,
    1.057 + 0.29 * lift + 0.12 * aim + 0.09 * tuck + 0.06 * transfer + 0.037 * trailing,
    -0.41 - 0.09 * aim - 0.04 * stop + 0.032 * trailing,
  );
  direction.set(
    0.92 - 0.3 * lift - 0.37 * aim - 0.095 * stop + 0.04 * swing,
    -0.32 + 1.09 * lift + 0.51 * aim + 0.14 * transfer - 0.05 * swing,
    -0.42 + 0.21 * sprint - 0.35 * aim - 0.15 * stop - 0.08 * gait.turn,
  );
  direction.normalize().applyQuaternion(inverse.copy(body.quaternion).invert());
  blade.quaternion.setFromUnitVectors(up, direction);
}
