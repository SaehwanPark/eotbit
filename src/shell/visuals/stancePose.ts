import { MathUtils, Quaternion, Vector3, type Group } from 'three';

const up = new Vector3(0, 1, 0);
const axis = new Vector3();
const inverse = new Quaternion();
const rotation = new Quaternion();
const { lerp } = MathUtils;

// 손잡이는 가슴을 기준으로, 검의 축은 발을 기준으로 둔다. 어깨의 회전이 검에 두 번 더해지지 않는다.
export class Pose {
  readonly center = new Vector3();
  constructor(
    readonly torso = new Vector3(),
    height = 0,
    readonly hand = new Vector3(),
    readonly direction = new Vector3(),
    public length = 1,
    shift = 0,
    advance = 0,
  ) {
    this.center.set(shift, height, -advance);
    this.direction.normalize();
  }

  read(body: Group, blade: Group, length: number) {
    const { x, y, z } = body.rotation;
    this.torso.set(x, y, z);
    this.center.copy(body.position);
    this.hand.copy(blade.position);
    this.direction.copy(up).applyQuaternion(blade.quaternion).applyQuaternion(body.quaternion);
    this.length = length;
  }

  copy(source: Pose) {
    this.torso.copy(source.torso);
    this.center.copy(source.center);
    this.hand.copy(source.hand);
    this.direction.copy(source.direction);
    this.length = source.length;
  }

  face(delta: number, target: number) {
    // 공격 입력이 바꾼 발밑 좌표계로 직전 자세를 옮겨 월드의 손잡이와 검끝을 지킨다.
    // 검을 들 때는 ±π 경계에서도 준비 자세 쪽으로 짧게 돈다.
    const angle = this.torso.y + delta - target;
    this.torso.y = target + Math.atan2(Math.sin(angle), Math.cos(angle));
    this.center.applyAxisAngle(up, delta);
    this.direction.applyAxisAngle(up, delta);
  }

  mix(from: Pose, to: Pose, t: number) {
    this.torso.lerpVectors(from.torso, to.torso, t);
    this.center.lerpVectors(from.center, to.center, t);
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
    } else if (a.dot(b) < 0 && a.lengthSq() && b.lengthSq()) {
      // 직각보다 큰 선회는 정규화한 선형 보간의 중앙 한 틱에 회전이 몰린다.
      rotation.setFromUnitVectors(a, b);
      this.direction.copy(a).applyQuaternion(inverse.identity().slerp(rotation, t));
    } else this.direction.lerpVectors(a, b, t).normalize();
    this.length = lerp(from.length, to.length, t);
  }

  place(body: Group, blade: Group) {
    body.rotation.set(this.torso.x, this.torso.y, this.torso.z, 'YXZ');
    body.position.copy(this.center);
    blade.position.copy(this.hand);
    axis.copy(this.direction).applyQuaternion(inverse.copy(body.quaternion).invert());
    blade.quaternion.setFromUnitVectors(up, axis);
  }
}
