import type { PerspectiveCamera } from 'three';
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
