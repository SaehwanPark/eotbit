import type { PerspectiveCamera } from 'three';
import type { World } from '../../simulation/worldRuntime';

export function positionCamera(camera: PerspectiveCamera, world: World) {
  const view = world.view;
  camera.position.set(view.x, view.y, view.z);
  camera.lookAt(view.focusX, view.focusY, view.focusZ);
}
