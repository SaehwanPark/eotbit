import { MathUtils, Quaternion, Vector3, type Group } from 'three';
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
  ) {}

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
    this.direction.lerpVectors(from.direction, to.direction, t).normalize();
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
  new Vector3(-0.12, -0.56, -0.07),
  -0.084,
  new Vector3(0.22, 1.49, -0.43),
  new Vector3(0.59, 0.755, -0.38),
);
const snap = new Pose(
  new Vector3(-0.21, 0.03, 0.04),
  -0.133,
  new Vector3(0.035, 1.37, -0.59),
  new Vector3(0.025, -0.07, -1),
);
const lowLeft = new Pose(
  new Vector3(-0.16, 0.69, 0.12),
  -0.118,
  new Vector3(-0.175, 1.145, -0.407),
  new Vector3(-0.872, -0.386, -0.3),
);

export class GroundStroke {
  private readonly entry = new Pose();
  private readonly current = new Pose();
  private readonly rest = new Pose();
  hip = 0;
  plant = 0;

  place(fighter: Fighter, body: Group, blade: Group, length: number) {
    const { action, age } = fighter;
    this.plant = 0;
    if (action.kind !== 'ATTACK' || action.aerial || action.comboStep !== 1) return length;
    if (age === 0) this.entry.copy(this.current);
    this.rest.read(body, blade, length);
    const contact = action.activeAt - fighter.started;
    const settle = smoothstep(age, contact + 8, action.end - fighter.started);
    // 먼저 회전하는 골반이 왼발에 체중을 얹고, 왼손이 폼멜을 당기면서 어깨와 날이 뒤따른다.
    this.hip = lerp(0.35, -0.52, smoothstep(age, contact - 4, contact + 1));
    this.plant = smoothstep(age, 0, contact - 2) * (1 - settle);
    if (age < contact - 3) {
      this.current.mix(this.entry, highRight, smoothstep(age, 0, contact - 3));
    } else if (age < contact) {
      const t = (age - contact + 3) / 3;
      this.current.mix(highRight, snap, t * (0.25 + 0.75 * t));
    } else if (age < contact + 4) {
      const t = (age - contact) / 4;
      this.current.mix(snap, lowLeft, 1 - (1 - t) ** 2);
    } else this.current.mix(lowLeft, this.rest, settle);
    this.current.place(body, blade);
    return this.current.length;
  }

  // 렌더 프레임이 없어도 그 틱에 실제로 쥔 손잡이에서 다음 준비가 시작된다.
  remember(body: Group, blade: Group, length: number) {
    this.current.read(body, blade, length);
  }
}
