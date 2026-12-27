import { enemyHpScale } from '../domain/combat/constants';
import type { EntityId } from '../domain/shared/units';
import type { Polarity } from '../domain/combat/polarity';
import { HZ } from './fixedLoop';

// 적의 중심에서 공격을 받은 쪽 표면까지의 거리.
export const contactDepth = 0.56;

export class Enemy {
  hp: number;
  ground = 0;
  lift = 0;
  poise = 100;
  forceX = 0;
  forceZ = 0;
  directKill = -Infinity;
  lastHit = -Infinity;
  groggyUntil = 0;
  lastSwing = -Infinity;
  respawnAt = Infinity;
  protected readonly baseHp: number;

  constructor(
    readonly id: EntityId,
    public x: number,
    public z: number,
    public polarity: Polarity,
    baseHp: number,
    readonly baseResonance = 100,
    readonly maxPoise = 100,
  ) {
    this.baseHp = Math.round(baseHp * enemyHpScale);
    this.hp = this.baseHp;
    this.poise = maxPoise;
  }

  get maxHp() {
    return this.baseHp;
  }
  heightAt(tick: number) {
    return this.ground + this.lift + (tick < this.groggyUntil ? 0.85 : 1.42);
  }

  // 반동은 그리기에만 쓰고 적의 이동과 충돌 중심은 바꾸지 않는다.
  contact(
    tick: number,
    damage: number,
    castPolarity: Polarity,
    dx: number,
    dz: number,
    weight: number,
  ) {
    const length = Math.max(0.001, Math.hypot(dx, dz));
    const weak = castPolarity !== this.polarity;
    const impulse = weight * (weak ? 1.42 : 1);
    this.forceX = (dx / length) * impulse;
    this.forceZ = (dz / length) * impulse;
    this.hurt(damage, tick);
    if (this.hp === 0) this.directKill = tick;
    return {
      target: this.id,
      damage,
      castPolarity,
      weak,
      x: this.x - (dx / length) * contactDepth,
      y: this.heightAt(tick),
      z: this.z - (dz / length) * contactDepth,
    };
  }

  hurt(damage: number, tick: number) {
    if (this.hp <= 0) return;
    this.hp = Math.max(0, this.hp - damage);
    this.lastHit = tick;
    if (this.hp === 0) this.respawnAt = tick + 2 * HZ;
  }

  update(tick: number) {
    if (tick >= this.respawnAt) {
      this.hp = this.maxHp;
      this.poise = 100;
      this.respawnAt = Infinity;
    }
  }
}
