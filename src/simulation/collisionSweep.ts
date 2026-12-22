import { lightAttack } from '../domain/combat/constants';

const arcLimit = Math.cos((lightAttack.arcDegrees * Math.PI) / 360);

// 전방 축은 (sin(yaw), -cos(yaw))이다. 중심까지의 거리와 부채꼴 경계를 모두 포함한다.
export function withinSwing(dx: number, dz: number, yaw: number, reach: number): boolean {
  const distanceSquared = dx * dx + dz * dz;
  if (distanceSquared > reach * reach) return false;
  return dx * Math.sin(yaw) - dz * Math.cos(yaw) >= arcLimit * Math.sqrt(distanceSquared);
}
