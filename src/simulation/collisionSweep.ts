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
  entryNormal?: { x: number; y: number; z: number },
): boolean {
  const dx = bx - ax,
    dy = by - ay,
    dz = bz - az;
  const lengthSquared = dx * dx + dy * dy + dz * dz;
  const dot = ax * dx + ay * dy + az * dz;
  const fraction = lengthSquared === 0 ? 0 : Math.min(1, Math.max(0, -dot / lengthSquared));
  const x = ax + dx * fraction,
    y = ay + dy * fraction,
    z = az + dz * fraction;
  const hit = x * x + y * y + z * z <= radius * radius;
  if (hit && entryNormal) {
    // 판정에 쓴 두 반경의 합으로 최초 접촉을 찾는다. 이미 겹쳤다면 시작점이 입사 쪽이다.
    const outside = ax * ax + ay * ay + az * az - radius * radius;
    const discriminant = Math.max(0, dot * dot - lengthSquared * outside);
    const t = outside > 0 ? (-dot - Math.sqrt(discriminant)) / lengthSquared : 0;
    const nx = ax + dx * t,
      ny = ay + dy * t,
      nz = az + dz * t;
    const length = Math.hypot(nx, ny, nz) || 1;
    entryNormal.x = nx / length;
    entryNormal.y = ny / length;
    entryNormal.z = nz / length;
  }
  return hit;
}
