import type { World } from './worldRuntime';

export const VERTICAL_FOV = 49;

// 화면에 그리는 구도와 E의 시야 검사를 같은 시점에서 계산한다.
export class CameraFrame {
  x = 0;
  y = 0;
  z = 0;
  focusX = 0;
  focusY = 0;
  focusZ = 0;
  fov = VERTICAL_FOV;
  aspect = 16 / 9;
  private yaw = 0;
  private pitch = 0;
  private radius = 8.6;
  private offset = 0.62;
  private lead = 2.2;
  private lift = 0;
  private sampled = -1;

  update(world: World, reset = false) {
    const { yaw, x, z, locked, tick } = world;
    const forwardX = Math.sin(yaw),
      forwardZ = -Math.cos(yaw);
    // 돌격이 코앞까지 오면 머리 너머로 표적이 보이게 한다. 처치 직후는 천천히 돌아온다.
    if (reset || this.sampled !== tick) {
      const range = locked ? Math.hypot(locked.x - x, locked.z - z) : Infinity;
      const close = Math.max(0, 1 - range / 7);
      // 보스에서 드론으로 표적을 옮겨도 높은 중앙 드론까지 보이도록 구도를 유지한다.
      const boss = locked && world.field?.boss;
      // 낙하참이 시작되면 지면의 피격 범위와 뛰어오른 검을 함께 담는다.
      this.lift += ((locked?.lift ?? 0) - this.lift) * (reset ? 1 : 0.27);
      const wide = boss ? Math.min(1, Math.max(0, (range - 3) / 8)) : 0;
      const pitch = locked
        ? 0.51 + close * 0.28 + Math.max(0, 3.8 - range) * 0.125 - wide * 0.21
        : world.pitch;
      const behind = { x: x - 3.5 * forwardX, z: z - 3.5 * forwardZ };
      const rim =
        world.field &&
        !boss &&
        (world.field.terrain.edgeDistance(behind.x, behind.z) > -0.6 ||
          world.field.traversal.gap(behind));
      // 보행 적이 등 뒤의 시선을 가릴 때 검과 발밑이 보일 만큼만 시점을 올린다.
      const crowded =
        !boss &&
        world.field?.enemies.some((e) => {
          if (!e.walking || e.hp <= 0 || Math.abs(e.ground - world.ground) > 1.8) return false;
          const dx = x - e.x,
            dz = z - e.z;
          const back = dx * forwardX + dz * forwardZ;
          return back > 0.6 && back < 3.7 && Math.abs(dx * forwardZ - dz * forwardX) < 1.05;
        });
      const crossing = world.field?.traversal.active;
      const minPitch = crowded
        ? 0.94
        : rim
          ? 0.81
          : world.fighter.airborne || crossing
            ? 0.68
            : -0.5;
      const blend = reset || this.sampled < 0 ? 1 : range < 3.8 ? 0.65 : 0.17;
      this.pitch += (Math.max(minPitch, pitch) - this.pitch) * blend;
      this.radius +=
        (8.6 + (rim ? 1.4 : 0) - close * 1.7 + (boss ? 1.15 : 0) + 1.24 * this.lift - this.radius) *
        blend;
      this.lead += ((locked ? Math.min(2.4, range * 0.48) : 2.2) - this.lead) * blend;
      const shoulder = (locked ? 0.28 + wide * 1.02 : 0.62) + world.barrage.pressure * 0.67;
      this.offset += (shoulder - this.offset) * blend;
      this.sampled = tick;
    }
    this.yaw = yaw;
    const levels =
      locked && !world.field?.boss ? Math.min(1, Math.abs(locked.ground - world.ground) / 3) : 0;
    this.fov = VERTICAL_FOV + Math.max(0, -this.pitch) * 64 + levels * 11;
    const { radius, lead, offset } = this;
    const distance = radius * Math.cos(this.pitch);
    this.focusX = x + lead * forwardX - offset * forwardZ;
    this.focusY =
      world.ground +
      0.9 +
      this.lift * 0.51 +
      (locked ? Math.min(1.25, Math.max(0, locked.ground - world.ground) * 0.4) : 0);
    this.focusZ = z + lead * forwardZ + offset * forwardX;
    this.x = this.focusX - forwardX * distance;
    this.y = this.focusY + radius * Math.sin(this.pitch);
    this.z = this.focusZ - forwardZ * distance;
    if (this.pitch < 0 && world.field) {
      // 올려다볼 때 지면 밑으로 카메라가 내려가지 않게 어깨 뒤에서 회전한다.
      const rise = -radius * Math.sin(this.pitch);
      this.y += rise;
      this.focusY += rise;
    }
    // 다리 아래에서 뛰어도 시선이 상판을 통과하지 않게 한다.
    const deck = world.field?.traversal.deck(world) ?? -Infinity;
    if (world.ground < deck - 0.25) {
      this.y = Math.min(this.y, deck - 0.6);
      this.focusY = Math.min(this.focusY, deck - 0.7);
      this.pitch = Math.atan2(this.y - this.focusY, distance);
    }
    if (world.field) {
      // 벽이나 상판이 검사와 렌즈 사이에 끼면 같은 시선 방향을 유지하며 당긴다.
      const eye = world.ground + 1.22;
      const hit = world.field.traversal.trace(x, eye, z, this.x, this.y, this.z);
      if (hit < 1) {
        const factor = Math.max(0.08, hit - 0.04);
        this.x = x + (this.x - x) * factor;
        this.y = eye + (this.y - eye) * factor;
        this.z = z + (this.z - z) * factor;
        this.focusX = x + (this.focusX - x) * factor;
        this.focusY = eye + (this.focusY - eye) * factor;
        this.focusZ = z + (this.focusZ - z) * factor;
      }
    }
  }

  contains(x: number, y: number, z: number) {
    const halfHeight = Math.tan((this.fov * Math.PI) / 360);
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
