import { MathUtils, Vector3, type Mesh } from 'three';
import type { World } from '../../simulation/worldRuntime';

// 판정용 보폭은 그대로 두고 각 장화의 렌더링 지지점을 월드에 기록한다.
export function bootSupport(shoe: Mesh) {
  const corner = new Vector3();
  const location = { x: 0, z: 0 };
  let previous: World['fighter'] | undefined;
  let tick = -Infinity;
  let planted = false;
  let x = 0,
    z = 0,
    yaw = 0,
    pitch = 0;

  function settle(world: World, ankle: Vector3, hip: Vector3, cos: number, sin: number) {
    // 윗길·절벽을 밟지 않도록 현재 높이에서 닿는 모서리만 고른다.
    for (let pass = 0; pass < 3; pass++) {
      let lowest = Infinity;
      for (let i = 0; i < 4; i++) {
        corner
          .set(i < 2 ? -0.1065 : 0.1065, -0.099, i % 2 === 0 ? -0.245 : 0.115)
          .applyQuaternion(shoe.quaternion);
        const px = ankle.x + corner.x,
          pz = ankle.z + corner.z;
        location.x = world.x + cos * px - sin * pz;
        location.z = world.z + sin * px + cos * pz;
        const floor = world.field?.traversal.surface(world, location) ?? 0;
        if (!Number.isFinite(floor) || Math.abs(floor - world.ground) > 0.46) continue;
        lowest = Math.min(lowest, world.ground + ankle.y + corner.y - floor);
      }
      if (!Number.isFinite(lowest)) return;
      if (planted || lowest < 0.004) ankle.y += 0.004 - lowest;
      // 가파른 내리막에서는 골반을 내리지 않고 보폭을 좁힌 뒤 경사를 다시 읽는다.
      const distance = hip.distanceTo(ankle);
      if (distance <= 1.088) return;
      const gain = Math.min(1, (2 * (distance - 1.08)) / distance);
      ankle.x += (hip.x - ankle.x) * gain;
      ankle.z += (hip.z - ankle.z) * gain;
    }
  }

  return (
    world: World,
    ankle: Vector3,
    hip: Vector3,
    contact: boolean,
    cos: number,
    sin: number,
  ) => {
    const fighter = world.fighter;
    const grounded = !fighter.airborne && fighter.hp > 0;
    if (previous !== fighter || tick !== world.tick) {
      const held =
        grounded &&
        contact &&
        (fighter.action.kind === 'LOCOMOTION' || fighter.action.kind === 'GUARD');
      if (held) {
        const targetX = world.x + cos * ankle.x - sin * ankle.z;
        const targetZ = world.z + sin * ankle.x + cos * ankle.z;
        const angle = shoe.rotation.y - world.facing;
        const dx = targetX - x,
          dz = targetZ - z;
        const distance = Math.hypot(dx, dz);
        if (!planted || previous !== fighter || world.tick !== tick + 1 || distance > 1.1) {
          x = targetX;
          z = targetZ;
          yaw = angle;
          pitch = shoe.rotation.x;
        } else {
          // 60Hz에서 발을 거두는 중과 체중을 실은 뒤의 이동·회전 속도를 구분한다.
          const rate = world.moving ? 0.047 : 0.005;
          const gain = distance > rate ? rate / distance : 1;
          x += dx * gain;
          z += dz * gain;
          const turn = angle - yaw;
          const delta = Math.atan2(Math.sin(turn), Math.cos(turn));
          const turnRate = world.moving ? 0.11 : 0.027;
          yaw += MathUtils.clamp(delta, -turnRate, turnRate);
          pitch += MathUtils.clamp(shoe.rotation.x - pitch, -0.04, 0.04);
        }
      }
      previous = fighter;
      planted = held;
      tick = world.tick;
    }
    if (planted) {
      ankle.x = (x - world.x) * cos + (z - world.z) * sin;
      ankle.z = -(x - world.x) * sin + (z - world.z) * cos;
      shoe.rotation.set(pitch, world.facing + yaw, 0, 'YXZ');
    }
    if (grounded && (world.field || planted)) settle(world, ankle, hip, cos, sin);
    shoe.position.copy(ankle);
  };
}
