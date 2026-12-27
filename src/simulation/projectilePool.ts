import { hazards } from '../domain/combat/constants';
import type { Polarity } from '../domain/combat/polarity';
import { FIXED_DT, HZ } from './fixedLoop';
import { segmentHitsSphere } from './collisionSweep';

export class ProjectilePool {
  count = 0;
  readonly entryNormal = { x: 0, y: 0, z: 0 };
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly z: Float32Array;
  readonly prevX: Float32Array;
  readonly prevY: Float32Array;
  readonly prevZ: Float32Array;
  readonly vx: Float32Array;
  readonly vy: Float32Array;
  readonly vz: Float32Array;
  readonly radius: Float32Array;
  readonly damage: Float32Array;
  readonly life: Uint16Array;
  readonly black: Uint8Array;
  readonly counter: Uint8Array;
  readonly steering: Uint8Array;
  readonly tide: Uint8Array;
  readonly pause: Uint8Array;
  private readonly columns: (Float32Array | Uint16Array | Uint8Array)[];

  constructor(readonly capacity = 768) {
    this.x = new Float32Array(capacity);
    this.y = new Float32Array(capacity);
    this.z = new Float32Array(capacity);
    this.prevX = new Float32Array(capacity);
    this.prevY = new Float32Array(capacity);
    this.prevZ = new Float32Array(capacity);
    this.vx = new Float32Array(capacity);
    this.vy = new Float32Array(capacity);
    this.vz = new Float32Array(capacity);
    this.radius = new Float32Array(capacity);
    this.damage = new Float32Array(capacity);
    this.life = new Uint16Array(capacity);
    this.black = new Uint8Array(capacity);
    this.counter = new Uint8Array(capacity);
    this.steering = new Uint8Array(capacity);
    this.tide = new Uint8Array(capacity);
    this.pause = new Uint8Array(capacity);
    this.columns = [
      this.tide,
      this.pause,
      this.x,
      this.y,
      this.z,
      this.prevX,
      this.prevY,
      this.prevZ,
      this.vx,
      this.vy,
      this.vz,
      this.radius,
      this.damage,
      this.life,
      this.black,
      this.counter,
      this.steering,
    ];
  }

  spawn(
    color: Polarity,
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    damage: number = hazards.projectileDamage,
    radius: number = hazards.projectileRadius,
    life = HZ * 3,
    steering = 0,
    returns = false,
  ) {
    if (this.count >= this.capacity) return false;
    const i = this.count++;
    this.x[i] = this.prevX[i] = x;
    this.y[i] = this.prevY[i] = y;
    this.z[i] = this.prevZ[i] = z;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.vz[i] = vz;
    this.black[i] = color === 'black' ? 1 : 0;
    this.damage[i] = damage;
    this.radius[i] = radius;
    this.life[i] = life;
    this.counter[i] = 0;
    this.steering[i] = steering;
    this.tide[i] = Number(returns);
    this.pause[i] = 0;
    return true;
  }

  // 모든 열은 동일한 capacity를 갖고 충돌·렌더링은 [0,count)만 순회한다.
  remove(i: number) {
    if (i < 0 || i >= this.count) return;
    const last = --this.count;
    if (i === last) return;
    for (const column of this.columns) column[i] = column[last]!;
  }

  // 반전 대기 중에는 이동·접촉하지 않는다. 제거된 슬롯은 다른 탄의 상태와 함께 교체된다.
  turnAtRim(i: number, cx: number, cz: number, r: number) {
    if (this.tide[i] !== 1) return false;
    if (this.pause[i]) {
      this.pause[i] = this.pause[i]! - 1;
      if (this.pause[i]) return true;
      this.tide[i] = 2;
      this.vx[i] = -this.vx[i]!;
      this.vz[i] = -this.vz[i]!;
      this.vy[i] = -this.vy[i]!;
      return false;
    }
    if (Math.hypot(this.x[i]! - cx, this.z[i]! - cz) < r) return false;
    this.pause[i] = hazards.tidePauseTicks;
    return true;
  }
  move(i: number) {
    this.prevX[i] = this.x[i]!;
    this.prevY[i] = this.y[i]!;
    this.prevZ[i] = this.z[i]!;
    this.x[i] = this.prevX[i]! + this.vx[i]! * FIXED_DT;
    this.y[i] = this.prevY[i]! + this.vy[i]! * FIXED_DT;
    this.z[i] = this.prevZ[i]! + this.vz[i]! * FIXED_DT;
    this.life[i] = this.life[i]! - 1;
  }

  steer(i: number, targetX: number, targetZ: number) {
    const dx = targetX - this.x[i]!,
      dz = targetZ - this.z[i]!;
    const distance = Math.hypot(dx, dz);
    // 접촉 직전에는 방향을 고정한다. 회피한 탄이 등을 향해 돌아오지 않는다.
    if (distance < 2.4) {
      this.steering[i] = 0;
      return;
    }
    this.steering[i] = this.steering[i]! - 1;
    const vx = this.vx[i]!,
      vz = this.vz[i]!;
    const speed = Math.hypot(vx, vz);
    const k = speed / distance;
    const x = vx * 0.88 + dx * k * 0.12,
      z = vz * 0.88 + dz * k * 0.12;
    const scale = speed / Math.max(0.001, Math.hypot(x, z));
    this.vx[i] = x * scale;
    this.vz[i] = z * scale;
  }

  hits(i: number, prevX: number, prevZ: number, x: number, z: number, prevGround = 0, ground = 0) {
    return segmentHitsSphere(
      this.prevX[i]! - prevX,
      this.prevY[i]! - hazards.playerHeight - prevGround,
      this.prevZ[i]! - prevZ,
      this.x[i]! - x,
      this.y[i]! - hazards.playerHeight - ground,
      this.z[i]! - z,
      this.radius[i]! + hazards.playerRadius,
      this.entryNormal,
    );
  }
}
