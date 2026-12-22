import { PerspectiveCamera } from 'three';
import type { World } from '../../simulation/worldRuntime';

export function positionCamera(camera: PerspectiveCamera, world: World) {
  const { yaw, x, z, locked } = world;
  const range = locked ? Math.hypot(locked.x - x, locked.z - z) : Infinity;
  const close = locked ? Math.min(1, Math.max(0, 1 - range / 7)) : 0;
  const pitch = locked ? 0.51 + close * 0.28 : world.pitch;
  const forwardX = Math.sin(yaw);
  const forwardZ = -Math.cos(yaw);
  const radius = 8.6 - close * 1.7;
  const distance = radius * Math.cos(pitch);
  const lead = locked ? Math.min(2.4, range * 0.48) : 2.2;
  const offset = locked ? 0.28 : 0.62;
  const focusX = x + lead * forwardX - offset * forwardZ;
  const focusZ = z + lead * forwardZ + offset * forwardX;
  camera.position.set(
    focusX - forwardX * distance,
    0.9 + radius * Math.sin(pitch),
    focusZ - forwardZ * distance,
  );
  camera.lookAt(focusX, 0.9, focusZ);
}
