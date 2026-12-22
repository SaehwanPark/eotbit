import type { EntityId } from '../domain/shared/units';
import type { Polarity } from '../domain/combat/polarity';
import { HZ } from './fixedLoop';

export class Enemy {
  hp: number;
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
  ) {
    this.hp = maxHp;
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
      this.respawnAt = Infinity;
    }
  }
}
