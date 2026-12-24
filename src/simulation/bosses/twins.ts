import { exchange } from '../../domain/bosses/final';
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
  override get maxHp() {
    return this.twins.maxHp;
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
  swapping = false;
  swapped = false;
  constructor(arena: Site) {
    super(arena, 7);
  }
  override reset() {
    super.reset();
    this.swapping = this.swapped = false;
    this.cycle = 0;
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
  private swap(w: World) {
    const p = this.partner;
    [this.x, p.x] = [p.x, this.x];
    [this.z, p.z] = [p.z, this.z];
    this.polarity = opposite(this.polarity);
    p.polarity = opposite(this.polarity);
    this.charge = 'idle';
    w.emit({
      type: 'BOSS_SWITCH',
      tick: w.tick,
      boss: this.kind,
      phase: this.phase,
      polarity: this.polarity,
    });
  }
  private advanceLink(w: World) {
    this.advanceDash(w, 42);
    if (w.fighter.parriedAt !== w.tick) return false;
    this.brokenUntil = w.tick + 168;
    this.groggyUntil = this.partner.groggyUntil = this.brokenUntil;
    this.cue = '';
    this.swapping = false;
    w.barrage.clear();
    return true;
  }
  private exchangeRoles(w: World) {
    const { tick, barrage } = w,
      p = this.partner;
    if (this.extensionAt === null) {
      this.phase = 2;
      this.extensionAt = this.cycle = tick;
      this.charge = 'idle';
      barrage.clear();
      w.emit({ type: 'BOSS_PHASE', tick, boss: this.kind, phase: 2, polarity: this.polarity });
    }
    if (tick - this.cycle >= exchange.cycle) this.cycle = tick;
    const age = tick - this.cycle;
    if (age === 0) {
      this.chain(w, '역할 교대');
      this.swapping = true;
      this.swapped = false;
      this.cue = '역할 교대  ·  금빛은 돌격, 푸른 두 줄은 빔';
    }
    if (age === exchange.swap) {
      this.swap(w);
      this.swapping = false;
      this.swapped = true;
      this.cue = '교대 완료  ·  빔 흡수 후 돌격 쳐내기';
    }
    if (age === exchange.beam)
      barrage.beams[0]!.aim(w, p.x, p.z, Math.atan2(w.x - p.x, p.z - w.z), p.polarity, 48);
    if (age === exchange.aim) {
      this.cue = '새 돌격  ·  쳐내면 연결 해제';
      this.warn(w, exchange.rush - exchange.aim);
    }
    if (age === exchange.rush) {
      this.dash(w);
      this.cue = '';
      this.swapped = false;
    }
    if (this.charge === 'rush' && this.advanceLink(w)) this.cycle = this.brokenUntil;
    else if (age < exchange.swap)
      this.approach(this.arena.x + (this.polarity === 'white' ? -4 : 4), this.arena.z, 9);
  }
  override think(w: World) {
    const { tick, barrage } = w;
    const p = this.partner;
    if (tick < this.brokenUntil) return;
    if (
      (this.hard && this.hp < this.maxHp * 0.55 && this.charge === 'idle') ||
      this.extensionAt !== null
    )
      return this.exchangeRoles(w);
    const age = tick - this.cycle;
    const period = this.phase === 1 ? 324 : 282;
    if (age >= period) {
      this.cycle = tick;
      this.phase = this.hp < this.maxHp * 0.55 ? 2 : 1;
      this.swap(w);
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
      if (this.advanceLink(w)) this.cycle = this.brokenUntil - period;
    } else if (age < 130)
      this.approach(this.arena.x + (this.polarity === 'white' ? -4 : 4), this.arena.z, 9);
  }
}
