import type { World } from './worldRuntime';

export const VERTICAL_FOV = 49;
export const freeView = { radius: 8.6, offset: 0.62, lead: 2.2, height: 0.9, tilt: 0.278 };

function onRidge(world: World) {
  const layout = world.field?.layout;
  return !world.practice && layout?.stageId === 1 && layout.generatorVersion === 6;
}

export function initialTilt(world: World) {
  return onRidge(world) ? 0.168 : freeView.tilt;
}

// Keep the silhouette clear of the road ahead. Give back the usual field
// of view before a nearby attack, without steering the player's yaw or pitch.
function approach(world: World) {
  const field = world.field;
  if (!field || world.locked || field.boss || !onRidge(world)) return 0;
  let distance = 19;
  for (const e of field.enemies) {
    if (e.hp > 0) distance = Math.min(distance, Math.hypot(world.x - e.x, world.z - e.z));
  }
  const t = Math.max(0, (distance - 7) / 12);
  return t * t * (3 - 2 * t);
}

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
  private radius = freeView.radius;
  private offset = freeView.offset;
  private lead = freeView.lead;
  private lift = 0;
  private followY = 0;
  private takeoffY = 0;
  private sampled = -1;
  private gateLock = 0;
  private gateZoom = 0;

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
      // 표적의 도약과 첫밤의 높은 광륜을 발밑 판정과 함께 담는다.
      // 조준점은 몸통에 남기고 시점의 높이와 거리만 보정한다.
      const upper = locked && locked === world.field?.night ? 1.9 : (locked?.lift ?? 0);
      this.lift += (upper - this.lift) * (reset ? 1 : 0.27);
      const wide = boss ? Math.min(1, Math.max(0, (range - 3) / 8)) : 0;
      // Ease the locked keeper into the same frame as the fighter. Start
      // before the rush reaches the close pitch ramp. Keep the lens fixed.
      const keeper = world.field?.monolith;
      const framing = keeper?.active && locked === keeper && onRidge(world);
      const u = framing ? Math.max(0, Math.min(1, (13 - range) / 8)) : 0;
      const nearGate = u * u * (3 - 2 * u);
      const headroom = framing ? 0.24 + 0.78 * nearGate : 0;
      const pitch = locked
        ? 0.51 + close * 0.28 + Math.max(0, 3.8 - range) * 0.125 - wide * 0.21 - nearGate * 0.09
        : world.pitch;
      // 점프 중에는 시선 각도를 유지하고 발 높이 변화만 일부 따라간다.
      if (reset || !world.fighter.airborne) this.takeoffY = world.ground;
      const rise = world.ground - this.takeoffY;
      // 잠기는 지붕에서 떨어질 때에는 직전 고정석이 보이도록 렌즈를 수면 위에 남긴다.
      const falling = !locked && world.field?.clockwork?.zone === 'bridge' && world.ground < -0.2;
      const targetY = falling ? -0.2 : world.ground - Math.max(0, Math.min(1.6, rise * 0.65));
      const blend = reset || this.sampled < 0 ? 1 : range < 3.8 ? 0.65 : 0.17;
      // 선돌지기의 빔을 계속 받아 내는 동안에만 검과 입사점을 가까이 본다.
      // 조준·시야 검사와 렌더가 같은 렌즈를 쓴다. 잠금 중에는 빔 때문에 당기지 않는다.
      const field = world.field;
      const held = world.barrage.pressure;
      let draw = 0;
      if (
        !locked &&
        held &&
        field?.layout.stageId === 1 &&
        field.layout.generatorVersion === 6 &&
        field.monolith.active
      ) {
        const distance = Math.hypot(x - field.monolith.x, z - field.monolith.z);
        const room = Math.max(0, Math.min(1, (distance - 4.45) / 2.58));
        const settled = Math.max(0, Math.min(1, (tick - world.barrage.absorbedAt) / 19));
        draw = held * room * settled * settled * (3 - 2 * settled);
      }
      this.followY += (targetY + 0.167 * draw + headroom - this.followY) * (reset ? 1 : 0.24);
      this.pitch += (pitch - this.pitch) * blend;
      const travel = approach(world);
      // The second cut gives the lens time to clear the path of the
      // overhead return. Never change the look angle chosen by the player.
      const { action, sprinting } = world.fighter;
      const overhead = action.kind === 'ATTACK' && action.comboStep >= 2;
      const running = sprinting && !world.fighter.airborne;
      const advance = travel * (overhead ? 0.55 : running ? 2.56 : 1.87);
      const pull = travel && !reset ? (running ? 0.084 : 0.112) : blend;
      this.radius +=
        (freeView.radius -
          advance -
          1.334 * draw -
          close * 1.7 +
          (boss ? 1.15 : 0) +
          nearGate * 1.02 +
          1.24 * this.lift -
          this.radius) *
        pull;
      this.lead += ((locked ? Math.min(2.4, range * 0.48) : freeView.lead) - this.lead) * blend;
      const flank = freeView.offset + travel * (overhead ? 0.56 : running ? 0.25 : 0.42);
      const shoulder = (locked ? 0.28 + wide * 1.02 : flank) + held * 0.67 - draw * 0.384;
      this.offset += (shoulder - this.offset) * pull;
      // Only the opening lift of the first keeper. Finish before the first
      // fan (age 45), even on a late lock. Let go smoothly on unlock.
      const clock = keeper?.patternClock;
      const age = clock ? tick - clock.since : Infinity;
      if (reset || !keeper?.active || !onRidge(world) || clock?.phase !== 1 || age >= 44) {
        this.gateLock = this.gateZoom = 0;
      } else {
        const tracking = locked === keeper && range > 12 && !world.fighter.airborne;
        this.gateLock = Math.max(0, Math.min(21, this.gateLock + (tracking ? 1 : -2)));
        const enter = this.gateLock / 21;
        const leave = Math.min(1, Math.max(0, (44 - age) / 21));
        this.gateZoom = 0.29 * enter * enter * (3 - 2 * enter) * leave * leave * (3 - 2 * leave);
      }
      this.sampled = tick;
    }
    // 구름 너머 목적지는 도입부에만 비춘다. 이동을 시작하면 입력 시점으로 돌아온다.
    if (world.campaign?.opening && world.field?.layout.stageId === 6) this.pitch = -0.32;
    this.yaw = yaw;
    const levels =
      locked && !world.field?.boss ? Math.min(1, Math.abs(locked.ground - this.takeoffY) / 3) : 0;
    this.fov = VERTICAL_FOV + Math.max(0, -this.pitch) * 64 + levels * 11;
    const { lead, offset } = this;
    let radius = this.radius;
    if (this.gateZoom > 0) {
      // Scale focal length and the depth of the fighter's centre together.
      // The offset stays in world space, so the escape lane stays beside them.
      const depth = radius - lead * Math.cos(this.pitch);
      radius += depth * this.gateZoom;
      this.fov =
        (360 / Math.PI) * Math.atan(Math.tan((this.fov * Math.PI) / 360) / (1 + this.gateZoom));
    }
    const distance = radius * Math.cos(this.pitch);
    this.focusX = x + lead * forwardX - offset * forwardZ;
    this.focusY =
      this.followY +
      freeView.height +
      this.lift * 0.51 +
      (locked ? Math.min(1.25, Math.max(0, locked.ground - this.followY) * 0.4) : 0);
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
    const angle = Math.atan2(
      this.y - this.focusY,
      Math.hypot(this.x - this.focusX, this.z - this.focusZ),
    );
    const depth = longitudinal * Math.cos(angle) - dy * Math.sin(angle);
    const elevation = longitudinal * Math.sin(angle) + dy * Math.cos(angle);
    return (
      depth > 0.1 &&
      depth < 180 &&
      Math.abs(elevation) <= depth * halfHeight &&
      Math.abs(lateral) <= depth * halfHeight * this.aspect
    );
  }
}
