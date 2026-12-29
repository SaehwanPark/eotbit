import { type Polarity } from '../domain/combat/polarity';
import { SprintPivot } from './sprintPivot';
import type { World } from './worldRuntime';

const boot = (side: number) => ({
  side,
  x: 0,
  z: 0,
  lift: 0,
  pitch: 0,
  heading: 0,
  planted: false,
});
const smooth = (x: number) => x * x * (3 - 2 * x);
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

// 발의 지지점은 월드 좌표다. 렌더를 건너뛴 틱에도 착지와 발소리가 일치해야 한다.
export class Footwork {
  readonly feet = [boot(-1), boot(1)] as const;
  phase = 0;
  heading = 0;
  weight = 0;
  run = 0;
  wind = 0;
  brake = 0;
  private walking = false;
  private sprinting = false;
  private freeSprintAt = -Infinity;
  pivot: SprintPivot | null = null;
  brakedAt = -Infinity;

  private initialized = false;

  private previousFacing = 0;
  private polarity: Polarity = 'white';
  private switchedAt = -Infinity;
  private airTicks = 0;
  private landedAt = -Infinity;
  turn = 0;
  transfer = 0;
  guardPose = 0;
  lockedPose = 0;
  tuck = 0;
  landing = 0;
  push = 0;

  get swing() {
    return this.weight * Math.cos((this.phase - 0.035) * 2 * Math.PI);
  }

  // 입력 방향과 판정은 즉시 바뀐다. 보통 선회에서는 어깨와 검에만 여운을 남긴다.
  private transition(world: World) {
    const { fighter, facing, tick } = world;
    const delta = wrap(facing - this.previousFacing);
    this.previousFacing = facing;
    this.turn =
      this.initialized && fighter.action.kind === 'LOCOMOTION'
        ? Math.max(-0.61, Math.min(0.61, this.turn + delta)) * 0.78
        : 0;
    if (this.initialized && fighter.polarity !== this.polarity) this.switchedAt = tick;
    this.polarity = fighter.polarity;
    const elapsed = tick - this.switchedAt;
    this.transfer = elapsed < 12 ? Math.sin((Math.PI * elapsed) / 12) : 0;
    // 막기는 첫 틱에 들어 올리고 해제할 때만 짧게 내린다.
    this.guardPose =
      fighter.action.kind === 'GUARD'
        ? 1
        : fighter.action.kind === 'LOCOMOTION' && !fighter.airborne
          ? Math.max(0, this.guardPose - 0.2)
          : 0;
    this.lockedPose += (Number(!!world.locked) - this.lockedPose) * 0.22;
    this.jumpPose(world);
    return delta;
  }

  private jumpPose(world: World) {
    const { fighter, tick } = world;

    if (fighter.airborne) {
      if (fighter.launched) this.airTicks = 0;
      this.airTicks++;
      const clearance = world.ground - world.flight.floor;
      const extend = world.flight.rising ? 1 : smooth(Math.min(1, Math.max(0, clearance / 1.2)));
      this.tuck = smooth(Math.min(1, this.airTicks / 14)) * extend;
      this.push = fighter.launched || world.flight.rising ? Math.max(0, 1 - this.airTicks / 8) : 0;
      this.landing = 0;
    } else {
      if (this.airTicks > 3) this.landedAt = tick;
      this.airTicks = this.tuck = this.push = 0;
      const age = tick - this.landedAt;
      this.landing = age < 3 ? smooth((age + 1) / 4) : 1 - smooth(Math.min(1, (age - 3) / 10));
    }
  }

  private alignStride(world: World, angle: number, delta: number, half: number, support: number) {
    const direction = Math.cos(angle - this.heading);
    const freeSprint = this.sprinting && !world.locked;
    // 두 키 사이에 한 렌더 구간(최대 3틱) 동안 이동 입력이 비어도 같은 반전이다.
    if (
      freeSprint &&
      world.tick - this.freeSprintAt <= 4 &&
      Math.abs(delta) > (5 * Math.PI) / 6 &&
      direction < -0.8
    ) {
      const arc = wrap(delta + (this.pivot?.yaw ?? 0));
      this.pivot = new SprintPivot(world, arc, angle, half, support);
    } else if (!this.walking) {
      this.pivot = null;
      this.phase = 0.125;
      for (const foot of this.feet) foot.planted = false;
    } else if (direction < 0.45) {
      // 횡이동 반전은 몸을 돌리는 동작이 아니다. 발 교대와 착지 시계를 이어 간다.
      this.pivot = null;
    }
    this.freeSprintAt = freeSprint ? world.tick : -Infinity;
    this.heading = angle;
  }

  advance(world: World, dx: number, dz: number, distance = 0) {
    const { fighter, facing, x, z } = world;
    const delta = this.transition(world);
    const dash = fighter.action.kind === 'DODGE';
    const walking = !fighter.airborne && !dash && world.moving;
    const guard = fighter.action.kind === 'GUARD';
    // 달리다 멈춘 한 틱만 제동한다. 막기나 베기로 바뀌면 새 동작이 우선이다.
    if (this.sprinting && !walking && !fighter.airborne && fighter.action.kind === 'LOCOMOTION')
      this.brakedAt = world.tick;
    this.sprinting = walking && fighter.sprinting;
    this.run += (Number(this.sprinting) - this.run) * 0.3;
    this.weight += (Number(walking) - this.weight) * 0.32;
    this.wind +=
      ((dash ? 2 : fighter.airborne ? 1.2 : this.weight * (1 + this.run)) - this.wind) * 0.16;
    if (dash || walking || fighter.airborne) this.brake = 0;
    else if (this.walking) this.brake = 1;
    else this.brake = Math.max(0, this.brake - 0.125);
    // 한 걸음의 이동 거리와 접지 비율을 함께 조절해 발이 몸에서 너무 멀어지지 않게 한다.
    const half = guard ? 0.79 : 1.48 + this.run * 0.72;
    const support = guard ? 0.54 : 0.43 - 0.15 * this.run;
    const reach = support * half;
    if (world.locked || fighter.airborne || fighter.action.kind !== 'LOCOMOTION') {
      this.freeSprintAt = -Infinity;
      this.pivot = null;
    }
    if (walking) {
      this.alignStride(world, Math.atan2(dx, -dz), delta, half, support);
      if (!this.pivot) this.phase = (this.phase + distance / (2 * half)) % 1;
    } else if (fighter.action.kind === 'DODGE') this.heading = fighter.action.angle;
    if (this.pivot) {
      this.turn = 0;
      this.phase = this.pivot.advance(world.tick, distance / (2 * half));
      if (this.pivot.blend === 1) this.pivot = null;
    }
    const pivot = this.pivot;
    const footFacing = facing - (pivot?.yaw ?? 0);
    const lateral = walking || dash ? Math.sin(this.heading - facing) : 0;
    const forward = Math.cos(this.heading - facing);
    // 횡이동에서는 양발이 교차하지 않게 진행축에 수직인 간격도 남긴다.
    const width = 0.19 + 0.1 * this.guardPose;
    const drive = dash && world.moving ? Math.max(0, 1 - fighter.age / 12) : 0;
    const along = dash
      ? 0.26 + drive * 0.17
      : guard
        ? 0.21
        : 0.08 + this.tuck * 0.29 + this.landing * 0.12;
    // 누적 이동량은 보존하고, 발을 딛는 경계에서만 삼각함수의 마지막 자리 오차를 없앤다.
    const stepPhase = Math.round((pivot?.phase ?? this.phase) * 1e9) / 1e9;
    for (const foot of this.feet) {
      const { side } = foot;
      const phase = (stepPhase + (side > 0 ? 0.5 : 0)) % 1;
      const stance = walking && phase < support;
      if (!dash && !walking && foot.planted && this.brake > 0.35) {
        foot.pitch *= 0.56;
        continue;
      }
      if (stance && side === pivot?.side) {
        // 180도 반전에서 디딘 발은 월드에 두고, 떠 있던 발만 닿을 때 한 번 울린다.
        foot.lift = Math.max(0, foot.lift - 0.105);
        foot.pitch *= 0.62;
        if (!foot.planted && !foot.lift)
          world.emit({ type: 'FOOTFALL', tick: world.tick, x: foot.x, z: foot.z });
        foot.planted = foot.lift === 0;
        continue;
      }
      if (stance && foot.planted) {
        const t = phase / support;
        foot.pitch = Math.max(0, 1 - t * 4) * 0.26 - Math.max(0, t * 4 - 3) * 0.44;
        continue;
      }
      const t = Math.max(0, (phase - support) / (1 - support));
      const progress = walking
        ? (stance ? 1 - (2 * phase) / support : 2 * smooth(t) - 1) * reach
        : -side * along;
      const dir = walking || dash ? this.heading : facing;
      const spread = side * width;
      const tx =
        x +
        Math.sin(dir) * progress +
        Math.cos(footFacing) * spread +
        Math.sin(facing) * spread * lateral;
      const tz =
        z -
        Math.cos(dir) * progress +
        Math.sin(footFacing) * spread -
        Math.cos(facing) * spread * lateral;
      const ease =
        !this.initialized || dash || stance
          ? 1
          : walking
            ? (0.36 + 0.64 * t) * (pivot ? 0.32 + 0.68 * pivot.blend : 1)
            : fighter.airborne
              ? 0.56
              : 0.31;
      foot.x += (tx - foot.x) * ease;
      foot.z += (tz - foot.z) * ease;
      const angle =
        walking || dash ? footFacing + Math.atan2(lateral, Math.abs(forward) + 0.35) : facing;
      foot.heading += wrap(angle - foot.heading) * ease;
      if (walking) {
        const lift = Math.sin(Math.PI * t) * (guard ? 0.09 : 0.24 + 0.17 * this.run);
        const pitch = stance ? 0.25 : -0.46 + 0.72 * smooth(t);
        if (pivot && !stance) {
          // 반대 발이 이미 공중이면 그 높이에서 새 보폭으로 넘어간다.
          foot.lift += (lift - foot.lift) * ease;
          foot.pitch += (pitch - foot.pitch) * ease;
        } else {
          foot.lift = lift;
          foot.pitch = pitch;
        }
      } else if (fighter.airborne) {
        foot.lift = (side > 0 ? 0.38 : 0.29) * this.tuck + 0.04;
        foot.pitch = -(0.14 + (side > 0 ? 0.67 : 0.21) * this.tuck);
      } else if (dash) {
        foot.lift = drive * (side > 0 ? 0.12 : 0.045);
        foot.pitch = -drive * (side > 0 ? 0.48 : 0.12);
      } else {
        foot.lift *= 1 - ease;
        foot.pitch *= 1 - ease;
      }
      if (stance && this.walking) {
        world.emit({ type: 'FOOTFALL', tick: world.tick, x: foot.x, z: foot.z });
      }
      foot.planted = stance;
    }
    this.initialized = true;
    this.walking = walking;
  }
}
