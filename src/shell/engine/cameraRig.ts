import { PerspectiveCamera } from 'three';
import type { World } from '../../simulation/worldRuntime';

export function positionCamera(camera: PerspectiveCamera, world: World) {
  const { yaw, pitch, x, z } = world;
  const forwardX = Math.sin(yaw);
  const forwardZ = -Math.cos(yaw);
  const distance = 8.6 * Math.cos(pitch);
  const focusX = x + 2.2 * forwardX - 0.62 * forwardZ;
  const focusZ = z + 2.2 * forwardZ + 0.62 * forwardX;
  camera.position.set(
    focusX - forwardX * distance,
    0.9 + 8.6 * Math.sin(pitch),
    focusZ - forwardZ * distance,
  );
  camera.lookAt(focusX, 0.9, focusZ);
}
