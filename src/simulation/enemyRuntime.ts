import type { EntityId } from '../domain/shared/units';
import type { Polarity } from '../domain/combat/polarity';
import { HZ } from './fixedLoop';

export class Enemy {
  hp: number;
  ground = 0;
  lift = 0;
  poise = 100;
  lastHit = -Infinity;
  groggyUntil = 0;
  lastSwing = -Infinity;
  respawnAt = Infinity;

  constructor(
    readonly id: EntityId,
    public x: number,
    public z: number,
    public polarity: Polarity,
    readonly maxHp: number,
    readonly baseResonance = 100,
    readonly maxPoise = 100,
  ) {
    this.hp = maxHp;
    this.poise = maxPoise;
  }

  heightAt(tick: number) {
    return this.ground + this.lift + (tick < this.groggyUntil ? 0.85 : 1.42);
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
