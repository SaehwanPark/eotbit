import type { PerspectiveCamera, Vector3 } from 'three';
import type { World } from '../../simulation/worldRuntime';

export function positionCamera(camera: PerspectiveCamera, world: World) {
  const view = world.view;
  if (camera.fov !== view.fov) {
    camera.fov = view.fov;
    camera.updateProjectionMatrix();
  }
  camera.position.set(view.x, view.y, view.z);
  camera.lookAt(view.focusX, view.focusY, view.focusZ);
}

// 벽 보정까지 끝난 초점에서 어깨 쪽 변위만 뺀다. 거리나 적중을 예측하지 않는다.
export function projectForward(
  { x, z, yaw, view }: World,
  camera: PerspectiveCamera,
  out: Vector3,
) {
  const dx = Math.sin(yaw);
  const dz = -Math.cos(yaw);
  const lead = (view.focusX - x) * dx + (view.focusZ - z) * dz;
  return out.set(x + lead * dx, view.focusY, z + lead * dz).project(camera);
}
