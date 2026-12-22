import { lightAttack } from '../domain/combat/constants';

const arcLimit = Math.cos((lightAttack.arcDegrees * Math.PI) / 360);

// 전방 축은 (sin(yaw), -cos(yaw))이다. 중심까지의 거리와 부채꼴 경계를 모두 포함한다.
export function withinSwing(dx: number, dz: number, yaw: number, reach: number): boolean {
  const distanceSquared = dx * dx + dz * dz;
  if (distanceSquared > reach * reach) return false;
  return dx * Math.sin(yaw) - dz * Math.cos(yaw) >= arcLimit * Math.sqrt(distanceSquared);
}

// 원점을 기준으로 두 물체의 상대 이동 선분을 검사한다. 정지한 빔은 양 끝점을 그대로 사용한다.
export function segmentHitsSphere(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  radius: number,
): boolean {
  const dx = bx - ax,
    dy = by - ay,
    dz = bz - az;
  const lengthSquared = dx * dx + dy * dy + dz * dz;
  const fraction =
    lengthSquared === 0
      ? 0
      : Math.min(1, Math.max(0, -(ax * dx + ay * dy + az * dz) / lengthSquared));
  const x = ax + dx * fraction,
    y = ay + dy * fraction,
    z = az + dz * fraction;
  return x * x + y * y + z * z <= radius * radius;
}
