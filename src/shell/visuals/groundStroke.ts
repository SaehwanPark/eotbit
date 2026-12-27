import { MathUtils, Vector3, type Group } from 'three';
import { lightAttack } from '../../domain/combat/constants';
import { HZ } from '../../simulation/fixedLoop';
import type { Fighter } from '../../simulation/fighter';
import { Pose } from './stancePose';
import { lockedDraw, lockedStroke } from './specialStroke';

const { smoothstep, lerp } = MathUtils;

const highRight = new Pose(
  new Vector3(-0.125, -0.61, -0.1),
  -0.096,
  new Vector3(0.22, 1.49, -0.43),
  new Vector3(0.59, 0.755, -0.38),
  1,
  0.049,
  -0.022,
);
const snap = new Pose(
  new Vector3(-0.25, 0.13, 0.048),
  -0.15,
  new Vector3(0.035, 1.37, -0.59),
  new Vector3(0.025, -0.07, -1),
  1,
  -0.068,
  0.063,
);
const lowLeft = new Pose(
  new Vector3(-0.186, 0.77, 0.16),
  -0.155,
  new Vector3(-0.175, 1.145, -0.407),
  new Vector3(-0.872, -0.386, -0.3),
  1,
  -0.091,
  0.046,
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
  1,
  -0.035,
  0.015,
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
  1: { ready: highRight, cross: snap, stop: lowLeft, recover: leftRest, hip: -0.67 },
  2: { ready: wideLeft, cross: rise, stop: collar, recover: rightRest, hip: 0.66 },
};
// 제동한 손을 가슴 앞으로 넘기는 데 쓸 틱. 회피는 세 틱 동안만 이어 붙인다.
const handoff = 9;
const grace = Math.round(lightAttack.chainGrace * HZ);

export class GroundStroke {
  private readonly entry = new Pose();
  private readonly current = new Pose();
  private readonly rest = new Pose();
  private readonly contact = new Pose();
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
  private facing = 0;
  private entryTurn = 0;
  turn = 0;
  hip = 0;
  plant = 0;
  pivot = 0;

  constructor(private readonly root: Group) {}

  private enter(fighter: Fighter, delta: number, ready: Pose) {
    if (fighter.age || this.entryTick === fighter.now) return;
    this.entryTick = fighter.now;
    this.entry.copy(this.current);
    this.entryTurn = Math.atan2(Math.sin(delta), Math.cos(delta));
    this.entry.face(this.entryTurn, ready.torso.y);
    this.startHip = this.hip;
    this.startPlant = this.plant;
    this.startPivot = this.pivot;
  }

  place(fighter: Fighter, body: Group, blade: Group, length: number, facing: number) {
    const { action, now, started } = fighter;
    const delta = this.owner === fighter ? facing - this.facing : 0;
    this.facing = facing;
    this.turn = 0;
    if (this.owner !== fighter) {
      this.owner = fighter;
      this.current.read(body, blade, length);
      this.entryTick = this.attackTick = this.switchTick = this.releaseAt = -Infinity;
      this.hip = this.plant = this.pivot = 0;
    }
    const cancel =
      this.attackTick === now - 1 && fighter.lastSwitch === now && fighter.lastRhythm === now;
    if (action.kind === 'RELEASE_MELEE' && action.target) {
      this.switchTick = this.releaseAt = -Infinity;
      this.enter(fighter, delta, lockedDraw);
      const plant = smoothstep(now, started, action.activeAt - 3);
      const relax = smoothstep(now, action.recoveryAt, action.end - 1);
      this.turn = this.entryTurn * (1 - plant);
      this.plant = lerp(this.startPlant, 1, plant) * (1 - relax);
      this.pivot = this.startPivot * (1 - plant);
      // 왼발을 딛고 골반부터 돌린 뒤 흉갑과 손을 오른쪽에서 제동한다.
      this.hip = lerp(
        lerp(this.startHip, -0.39, plant),
        0.56,
        smoothstep(now, action.activeAt - 6, action.activeAt + 3),
      );
      this.rest.read(body, blade, length);
      lockedStroke(fighter, this.root, this.entry, this.contact, this.rest, this.current);
    } else if (action.kind === 'ATTACK' && !action.aerial) {
      this.attackTick = now;
      this.switchTick = -Infinity;
      this.enter(
        fighter,
        delta,
        action.comboStep === 3 ? overhead : strokes[action.comboStep].ready,
      );
      const contact = action.activeAt - started,
        end = action.end - started;
      this.turn = this.entryTurn * (1 - smoothstep(fighter.age, 0, contact - 2));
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
    const prepare =
      step === 2 || Math.abs(this.entryTurn) > 0.5
        ? age / (contact - 3)
        : smoothstep(age, 0, contact - 3);
    const settle = smoothstep(age, contact + (step === 1 ? 5 : 7), end - 1);

    // 골반은 어깨보다 먼저 돌아간다. 2격은 오른발을 고정하고 왼발의 하중을 푼다.
    const wind = lerp(this.startHip, step === 1 ? 0.35 : -0.53, smoothstep(age, 0, 2));
    const drive = smoothstep(age, step === 1 ? 1.5 : 0, contact - (step === 1 ? 1 : 0));
    this.hip = lerp(wind, stroke.hip, drive) * (1 - 0.35 * settle);
    this.pivot = lerp(this.startPivot, step === 2 ? 1 : 0, smoothstep(age, 0, contact - 1));
    this.plant = lerp(this.startPlant, 1, smoothstep(age, 0, contact - 2)) - 0.2 * settle;
    if (age < contact - 3) this.current.mix(this.entry, stroke.ready, prepare);
    else if (age < contact) {
      const t = (age - contact + 3) / 3;
      this.current.mix(stroke.ready, stroke.cross, t * (0.25 + 0.75 * t));
      if (step === 1) {
        // 골반을 먼저 보내고 어깨는 한 박자 늦게, 손목은 판정 직전에 풀어 준다.
        this.current.center.lerpVectors(
          stroke.ready.center,
          stroke.cross.center,
          smoothstep(t, 0, 1),
        );
        this.current.torso.lerpVectors(stroke.ready.torso, stroke.cross.torso, t);
      }
    } else if (age < contact + 4) {
      const t = (age - contact) / 4;
      this.current.mix(stroke.cross, stroke.stop, 1 - (1 - t) ** (step === 1 ? 2.18 : 3));
      if (step === 1) {
        const brace = 1 - (1 - t) ** 2;
        this.current.torso.lerpVectors(stroke.cross.torso, stroke.stop.torso, brace);
        this.current.center.y -= 0.035 * Math.sin(t * Math.PI);
      }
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
