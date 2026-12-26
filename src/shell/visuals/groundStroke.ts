import { MathUtils, Quaternion, Vector3, type Group } from 'three';
import { lightAttack } from '../../domain/combat/constants';
import { HZ } from '../../simulation/fixedLoop';
import type { Fighter } from '../../simulation/fighter';

const up = new Vector3(0, 1, 0);
const axis = new Vector3();
const inverse = new Quaternion();
const { smoothstep, lerp } = MathUtils;

// 손잡이는 가슴을 기준으로, 검의 축은 발을 기준으로 둔다. 어깨의 회전이 검에 두 번 더해지지 않는다.
class Pose {
  constructor(
    readonly torso = new Vector3(),
    public height = 0,
    readonly hand = new Vector3(),
    readonly direction = new Vector3(),
    public length = 1,
  ) {
    this.direction.normalize();
  }

  read(body: Group, blade: Group, length: number) {
    const { x, y, z } = body.rotation;
    this.torso.set(x, y, z);
    this.height = body.position.y;
    this.hand.copy(blade.position);
    this.direction.copy(up).applyQuaternion(blade.quaternion).applyQuaternion(body.quaternion);
    this.length = length;
  }

  copy(source: Pose) {
    this.torso.copy(source.torso);
    this.height = source.height;
    this.hand.copy(source.hand);
    this.direction.copy(source.direction);
    this.length = source.length;
  }

  mix(from: Pose, to: Pose, t: number) {
    this.torso.lerpVectors(from.torso, to.torso, t);
    this.height = lerp(from.height, to.height, t);
    this.hand.lerpVectors(from.hand, to.hand, t);
    // 유예 끝에서 낮춘 검을 반대편으로 넘길 때 정면을 거친다. 두 축을 바로 더하면
    // 서로 상쇄되는 중간 틱에 날이 발을 향하고 손잡이가 튄다.
    const a = from.direction,
      b = to.direction;
    if (a.y < 0 && b.y < 0 && a.x * b.x < 0) {
      const yaw = lerp(Math.atan2(a.x, -a.z), Math.atan2(b.x, -b.z), t);
      const y = lerp(a.y, b.y, t);
      const width = Math.sqrt(1 - y * y);
      this.direction.set(width * Math.sin(yaw), y, -width * Math.cos(yaw));
    } else this.direction.lerpVectors(a, b, t).normalize();
    this.length = lerp(from.length, to.length, t);
  }

  place(body: Group, blade: Group) {
    body.rotation.set(this.torso.x, this.torso.y, this.torso.z, 'YXZ');
    body.position.y = this.height;
    blade.position.copy(this.hand);
    axis.copy(this.direction).applyQuaternion(inverse.copy(body.quaternion).invert());
    blade.quaternion.setFromUnitVectors(up, axis);
  }
}

const highRight = new Pose(
  new Vector3(-0.12, -0.6, -0.09),
  -0.084,
  new Vector3(0.22, 1.49, -0.43),
  new Vector3(0.59, 0.755, -0.38),
);
const snap = new Pose(
  new Vector3(-0.21, 0.07, 0.06),
  -0.133,
  new Vector3(0.035, 1.37, -0.59),
  new Vector3(0.025, -0.07, -1),
);
const lowLeft = new Pose(
  new Vector3(-0.16, 0.74, 0.14),
  -0.118,
  new Vector3(-0.175, 1.145, -0.407),
  new Vector3(-0.872, -0.386, -0.3),
);

const wideLeft = new Pose(
  new Vector3(-0.13, 0.84, 0.1),
  -0.137,
  new Vector3(-0.197, 1.175, -0.418),
  new Vector3(-0.945, -0.246, -0.197),
);
const rise = new Pose(
  new Vector3(-0.24, 0.08, -0.06),
  -0.162,
  new Vector3(-0.028, 1.195, -0.566),
  new Vector3(-0.03, 0.14, -1),
);
const collar = new Pose(
  new Vector3(-0.048, -0.75, -0.1),
  -0.053,
  new Vector3(0.226, 1.595, -0.412),
  new Vector3(0.844, 0.478, -0.235),
);

// 회복이 끝나도 곧바로 검을 거두지 않는다. 유예 중에만 이 자세에서 이동 자세로 풀린다.
const leftRest = new Pose(
  new Vector3(-0.115, 0.486, 0.065),
  -0.085,
  new Vector3(-0.152, 1.159, -0.408),
  new Vector3(-0.871, -0.375, -0.31),
);
const rightRest = new Pose(
  new Vector3(-0.095, -0.54, -0.046),
  -0.046,
  new Vector3(0.178, 1.486, -0.44),
  new Vector3(0.667, 0.603, -0.437),
);
const overhead = new Pose(
  new Vector3(0.055, -0.175, -0.035),
  -0.136,
  new Vector3(0.108, 1.841, -0.306),
  new Vector3(0.077, 0.963, 0.263),
);
const down = new Pose(
  new Vector3(-0.435, -0.158, 0.028),
  -0.215,
  new Vector3(0.124, 1.157, -0.48),
  new Vector3(0.188, -0.408, -0.893),
);
const strokes = {
  1: { ready: highRight, cross: snap, stop: lowLeft, recover: leftRest, hip: -0.56 },
  2: { ready: wideLeft, cross: rise, stop: collar, recover: rightRest, hip: 0.66 },
};
// 제동한 손을 가슴 앞으로 넘기는 데 쓸 틱. 회피는 세 틱 동안만 이어 붙인다.
const handoff = 9;
const grace = Math.round(lightAttack.chainGrace * HZ);

export class GroundStroke {
  private readonly entry = new Pose();
  private readonly current = new Pose();
  private readonly rest = new Pose();
  private readonly brake = new Pose();
  private owner?: Fighter;
  private entryTick = -Infinity;
  private attackTick = -Infinity;
  private switchTick = -Infinity;
  private releaseAt = -Infinity;
  private finish = leftRest;
  private startHip = 0;
  private startPlant = 0;
  private startPivot = 0;
  hip = 0;
  plant = 0;
  pivot = 0;

  place(fighter: Fighter, body: Group, blade: Group, length: number) {
    const { action, now, started } = fighter;
    if (this.owner !== fighter) {
      this.owner = fighter;
      this.current.read(body, blade, length);
      this.entryTick = this.attackTick = this.switchTick = this.releaseAt = -Infinity;
      this.hip = this.plant = this.pivot = 0;
    }
    const cancel =
      this.attackTick === now - 1 && fighter.lastSwitch === now && fighter.lastRhythm === now;
    if (action.kind === 'ATTACK' && !action.aerial) {
      this.attackTick = now;
      this.switchTick = -Infinity;
      if (!fighter.age && this.entryTick !== now) {
        this.entryTick = now;
        this.entry.copy(this.current);
        this.startHip = this.hip;
        this.startPlant = this.plant;
        this.startPivot = this.pivot;
      }
      const contact = action.activeAt - started,
        end = action.end - started;
      if (action.comboStep === 3) {
        this.rest.read(body, blade, length);
        this.slam(fighter.age, contact, end);
        this.releaseAt = -Infinity;
      } else {
        this.cut(action.comboStep, fighter.age, contact, end);
        this.releaseAt = action.end;
      }
    } else if (
      !fighter.airborne &&
      (action.kind === 'LOCOMOTION' || action.kind === 'DODGE') &&
      (cancel || (fighter.lastSwitch === this.switchTick && now - this.switchTick < handoff))
    ) {
      if (cancel && this.switchTick !== now) {
        this.switchTick = now;
        this.brake.copy(this.current);
        this.startHip = this.hip;
        this.startPlant = this.plant;
        this.startPivot = this.pivot;
      }
      this.releaseAt = -Infinity;
      return length;
    } else if (
      action.kind === 'LOCOMOTION' &&
      !fighter.airborne &&
      now >= this.releaseAt &&
      now - this.releaseAt < grace
    ) {
      this.rest.read(body, blade, length);
      const free = smoothstep(now - this.releaseAt, 0, grace);
      this.current.mix(this.finish, this.rest, free);
      this.plant = 0.8 * (1 - free);
    } else {
      this.switchTick = this.releaseAt = -Infinity;
      this.hip = this.plant = this.pivot = 0;
      return length;
    }
    this.current.place(body, blade);
    return this.current.length;
  }

  // 피격은 새 자세에 한 번만 적용한다. 실제 직전 파지와 새 목표를 섞은 뒤 팔 도달 거리를 맞춘다.
  follow(fighter: Fighter, body: Group, blade: Group, length: number) {
    const age = fighter.now - this.switchTick;
    if (age < 0 || age >= handoff) return;
    const dash = fighter.action.kind === 'DODGE';
    // 오른쪽에서 들어 올린 2격은 충격을 받은 뒤 손잡이가 위팔 곁에 머무르지 않게 한다.
    const first = this.brake.direction.x > 0.55 ? 0.31 : 0.03;
    const t = lerp(first, 1, Math.min(1, age / (dash ? 3 : handoff)));
    if (t >= 1) {
      this.switchTick = -Infinity;
      this.hip = this.plant = this.pivot = 0;
      return;
    }
    this.rest.read(body, blade, length);
    this.current.mix(this.brake, this.rest, t);
    if (this.brake.direction.x < -0.55 && !dash) {
      // 짧게 켜지는 새 날이 팔 안에 묻히지 않게 첫 제동 때 왼쪽을 열고 어깨 앞에서 거둔다.
      const reveal = 1 - smoothstep(age, 0, 5);
      this.current.torso.y += 0.22 * reveal;
      this.current.hand.x -= 0.068 * reveal;
      this.current.hand.z -= 0.089 * reveal;
      const lift = Math.sin(Math.PI * t);
      this.current.direction.y += 0.262 * lift;
      this.current.direction.normalize();
      this.current.hand.y += 0.098 * lift;
    }
    this.current.place(body, blade);
    this.hip = this.startHip * (1 - t);
    this.plant = this.startPlant * (1 - t);
    this.pivot = this.startPivot * (1 - t);
  }

  private cut(step: 1 | 2, age: number, contact: number, end: number) {
    const stroke = strokes[step];
    this.finish = stroke.recover;
    const prepare = step === 2 ? age / (contact - 3) : smoothstep(age, 0, contact - 3);
    const settle = smoothstep(age, contact + 7, end - 1);

    // 골반은 어깨보다 먼저 돌아간다. 2격은 오른발을 고정하고 왼발의 하중을 푼다.
    const wind = lerp(this.startHip, step === 1 ? 0.35 : -0.53, smoothstep(age, 0, 2));
    this.hip = lerp(wind, stroke.hip, smoothstep(age, contact - 6, contact));
    this.pivot = lerp(this.startPivot, step === 2 ? 1 : 0, smoothstep(age, 0, contact - 1));
    this.plant = lerp(this.startPlant, 1, smoothstep(age, 0, contact - 4)) - 0.2 * settle;
    if (age < contact - 3) this.current.mix(this.entry, stroke.ready, prepare);
    else if (age < contact) {
      const t = (age - contact + 3) / 3;
      this.current.mix(stroke.ready, stroke.cross, t * (0.25 + 0.75 * t));
    } else if (age < contact + 4) {
      const t = (age - contact) / 4;
      this.current.mix(stroke.cross, stroke.stop, 1 - (1 - t) ** 3);
    } else this.current.mix(stroke.stop, stroke.recover, settle);
  }

  private slam(age: number, contact: number, end: number) {
    const lift = smoothstep(age, 0, contact - 4);
    const fall = MathUtils.clamp((age - contact + 4) / 4, 0, 1);
    const brace = smoothstep(age, contact - 4, contact);
    const relax = smoothstep(age, contact + 8, end - 1);
    // 오른쪽 쇄골에서 머리 위로 모은 뒤 앞발을 짚는다. 골반 높이만 낮추고 발은 지면에 둔다.
    this.hip = lerp(lerp(this.startHip, 0.23, lift), -0.18, brace) * (1 - relax);
    this.pivot = lerp(this.startPivot, 1, lift) * (1 - brace);
    this.plant = lerp(this.startPlant, 1, lift) * (1 - relax);
    if (age < contact - 4) this.current.mix(this.entry, overhead, lift);
    else if (age < contact) this.current.mix(overhead, down, fall * fall);
    else this.current.mix(down, this.rest, relax);
  }

  // 렌더 프레임이 없어도 그 틱에 실제로 쥔 손잡이에서 다음 준비가 시작된다.
  remember(body: Group, blade: Group, length: number) {
    this.current.read(body, blade, length);
  }
}
