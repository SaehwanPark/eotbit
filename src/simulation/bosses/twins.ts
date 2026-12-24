import { entityId } from '../../domain/shared/units';
import { opposite } from '../../domain/combat/polarity';
import type { Site } from '../../domain/world/graph';
import { Enemy } from '../enemyRuntime';
import type { World } from '../worldRuntime';
import { Monolith } from './monolith';

class Partner extends Enemy {
  constructor(private readonly twins: Twins) {
    super(entityId(1001), twins.x, twins.z, 'black', twins.maxHp);
    this.hp = 0;
    this.ground = twins.ground;
  }
  override hurt(damage: number, tick: number) {
    this.twins.hurt(damage, tick);
    this.hp = this.twins.hp;
    // 처치 정산은 본체 하나만 받는다.
  }
}

// 돌격자는 항상 charge 판정을 갖고, 교대할 때 두 몸의 위치와 검 색을 함께 바꾼다.
export class Twins extends Monolith {
  readonly partner = new Partner(this);
  private cycle = 0;
  brokenUntil = 0;
  constructor(arena: Site) {
    super(arena, 7);
  }
  override reset() {
    super.reset();
    this.partner.hp = 0;
    this.partner.groggyUntil = this.brokenUntil = 0;
    this.partner.lastSwing = -Infinity;
  }
  protected override begin(w: World) {
    super.begin(w);
    this.x -= 4.4;
    Object.assign(this.partner, {
      hp: this.hp,
      polarity: 'black',
      x: this.arena.x + 4.4,
      z: this.z,
    });
    this.cycle = w.tick;
  }
  override hurt(damage: number, tick: number) {
    super.hurt(damage * (tick < this.brokenUntil ? 1 : 0.16), tick);
    this.partner.hp = this.hp;
  }
  override defeated(w: World) {
    this.partner.hp = 0;
    super.defeated(w);
  }
  override think(w: World) {
    const { tick, barrage } = w;
    const p = this.partner;
    if (tick < this.brokenUntil) return;
    const age = tick - this.cycle;
    const period = this.phase === 1 ? 324 : 282;
    if (age >= period) {
      this.cycle = tick;
      this.phase = this.hp < this.maxHp * 0.55 ? 2 : 1;
      [this.x, p.x] = [p.x, this.x];
      [this.z, p.z] = [p.z, this.z];
      this.polarity = opposite(this.polarity);
      p.polarity = opposite(this.polarity);
      this.charge = 'idle';
      w.emit({
        type: 'BOSS_SWITCH',
        tick,
        boss: this.kind,
        phase: this.phase,
        polarity: this.polarity,
      });
    }
    if (age === 30)
      barrage.beams[0]!.aim(w, p.x, p.z, Math.atan2(w.x - p.x, p.z - w.z), p.polarity, 54);
    if (this.phase === 2 && age === 127) {
      const aim = Math.atan2(w.x - p.x, p.z - w.z);
      for (let i = -2; i <= 2; i++) this.shoot(w, p.x, p.z, aim + i * 0.28, 12, 12, p.polarity);
      w.emit({ type: 'VOLLEY', tick, x: p.x, z: p.z, polarity: p.polarity });
    }
    if (age === 154) this.warn(w, this.phase === 1 ? 48 : 39);
    if (this.charge === 'warning' && tick === this.warningAt + this.warningLength) this.dash(w);
    if (this.charge === 'rush') {
      this.advanceDash(w, 42);
      if (w.fighter.parriedAt === tick) {
        this.brokenUntil = tick + 168;
        this.groggyUntil = p.groggyUntil = this.brokenUntil;
        this.cycle = this.brokenUntil - period;
        barrage.clear();
      }
    } else if (age < 130)
      this.approach(this.arena.x + (this.polarity === 'white' ? -4 : 4), this.arena.z, 9);
  }
}
