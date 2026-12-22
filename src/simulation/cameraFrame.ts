import type { World } from './worldRuntime';

export const VERTICAL_FOV = 49;
const halfHeight = Math.tan((VERTICAL_FOV * Math.PI) / 360);

// 화면에 그리는 구도와 E의 시야 검사를 같은 시점에서 계산한다.
export class CameraFrame {
  x = 0;
  y = 0;
  z = 0;
  focusX = 0;
  focusZ = 0;
  aspect = 16 / 9;
  private yaw = 0;
  private pitch = 0;

  update(world: World) {
    const { yaw, x, z, locked } = world;
    const range = locked ? Math.hypot(locked.x - x, locked.z - z) : Infinity;
    const close = locked ? Math.min(1, Math.max(0, 1 - range / 7)) : 0;
    this.pitch = locked ? 0.51 + close * 0.28 : world.pitch;
    this.yaw = yaw;
    const forwardX = Math.sin(yaw),
      forwardZ = -Math.cos(yaw);
    const radius = 8.6 - close * 1.7;
    const distance = radius * Math.cos(this.pitch);
    const lead = locked ? Math.min(2.4, range * 0.48) : 2.2;
    const offset = locked ? 0.28 : 0.62;
    this.focusX = x + lead * forwardX - offset * forwardZ;
    this.focusZ = z + lead * forwardZ + offset * forwardX;
    this.x = this.focusX - forwardX * distance;
    this.y = 0.9 + radius * Math.sin(this.pitch);
    this.z = this.focusZ - forwardZ * distance;
  }

  contains(x: number, y: number, z: number) {
    const dx = x - this.x,
      dy = y - this.y,
      dz = z - this.z;
    const longitudinal = dx * Math.sin(this.yaw) - dz * Math.cos(this.yaw);
    const lateral = dx * Math.cos(this.yaw) + dz * Math.sin(this.yaw);
    const depth = longitudinal * Math.cos(this.pitch) - dy * Math.sin(this.pitch);
    const elevation = longitudinal * Math.sin(this.pitch) + dy * Math.cos(this.pitch);
    return (
      depth > 0.1 &&
      depth < 180 &&
      Math.abs(elevation) <= depth * halfHeight &&
      Math.abs(lateral) <= depth * halfHeight * this.aspect
    );
  }
}
