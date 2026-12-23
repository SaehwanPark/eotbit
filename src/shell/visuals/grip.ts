import { Vector3, type Group } from 'three';

export const gripSpacing = 0.165;
export const shoulderWidth = 0.311;
export const shoulderHeight = 1.392;
const reach = 0.644;
const right = new Vector3(shoulderWidth, shoulderHeight, 0);
const left = new Vector3(-shoulderWidth, shoulderHeight, 0);
const center = new Vector3(),
  delta = new Vector3(),
  axis = new Vector3();

// 왼손이 손잡이 아래에 있는 만큼 왼쪽 어깨의 도달 구를 옮긴다.
// 두 구를 모두 벗어나면 교차 원판 위에서 가장 가까운 위치에 손잡이를 놓는다.
export function fitGrip(blade: Group) {
  const hand = blade.position;
  center.set(0, gripSpacing, 0).applyQuaternion(blade.quaternion).add(left);
  const far = hand.distanceToSquared(right) > hand.distanceToSquared(center) ? right : center;
  const near = far === right ? center : right;
  delta.subVectors(hand, far);
  if (delta.lengthSq() <= reach * reach) return;
  delta.setLength(reach).add(far);
  if (delta.distanceToSquared(near) <= reach * reach) {
    hand.copy(delta);
    return;
  }
  axis.subVectors(right, center);
  const radius = Math.sqrt(reach * reach - axis.lengthSq() / 4);
  center.lerp(right, 0.5);
  axis.normalize();
  hand.sub(center).addScaledVector(axis, -hand.dot(axis)).clampLength(0, radius).add(center);
}
