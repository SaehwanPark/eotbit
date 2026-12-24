import { completed } from '../../domain/progression/difficulty';
import { type Polarity } from '../../domain/combat/polarity';
import { entityId } from '../../domain/shared/units';
import type { Site } from '../../domain/world/graph';
import type { World } from '../worldRuntime';
import { Boss } from './boss';

export const sweepReach = 7;
export class FirstNight extends Boss {
  private since = 0;
  sweepAt = -Infinity;
  secondAt = -Infinity;
  sweepAngle = 0;
  shieldAt = -Infinity;
  private sigilAt = -Infinity;
  brokenAt = -Infinity;
  readonly extinguished = new Set<Polarity>();

  constructor(arena: Site) {
    super('eclipse', '해가 뜨기 전의 것 · 첫밤', arena, entityId(1300), 9400, 56000, 'black');
  }
  get shielding() {
    return this.shieldAt >= 0 && this.brokenAt < 0;
  }
  override reset() {
    super.reset();
    this.secondAt = this.shieldAt = this.sigilAt = this.brokenAt = this.sweepAt = -Infinity;
    this.sweepAngle = 0;
    this.extinguished.clear();
  }
  protected begin(w: World) {
    this.since = w.tick;
  }

  override hurt(damage: number, tick: number) {
    if (this.shielding || tick === this.brokenAt) return;
    const threshold = this.maxHp * 0.16;
    if (this.brokenAt < 0 && this.hp - damage <= threshold) {
      this.shieldAt = tick;
      this.hp = threshold;
      this.lastHit = tick;
      this.charge = 'idle';
      this.sweepAt = -Infinity;
      this.groggyUntil = 0;
    } else super.hurt(damage, tick);
  }

  release(color: Polarity, tick: number) {
    if (!this.shielding) return false;
    if (!this.extinguished.has(color)) this.sigilAt = tick;
    this.extinguished.add(color);
    if (this.extinguished.size === 2) this.brokenAt = tick;
    return true;
  }
  private fan(w: World, color: Polarity, supply = false) {
    const a = this.aim(w);
    for (let j = -3; j <= 3; j++)
      this.shoot(
        w,
        this.x,
        this.z,
        a + j * (supply ? 0.4 : 0.25),
        supply ? 10 : 15,
        supply ? 6 : 18,
        color,
      );
    w.emit({ type: 'VOLLEY', tick: w.tick, x: this.x, z: this.z, polarity: color });
  }
  private switchTo(w: World, color: Polarity) {
    if (this.polarity === color) return;
    this.polarity = color;
    w.emit({
      type: 'BOSS_SWITCH',
      boss: this.kind,
      phase: this.phase,
      tick: w.tick,
      polarity: color,
    });
  }
  override think(w: World) {
    const { tick, barrage } = w;
    if (this.shielding) {
      const age = tick - this.shieldAt;
      // 새 문양을 끈 해방의 후딜 안에 보급탄이 겹치지 않게 한다. 같은 색 재타격은 연장하지 않는다.
      if (age === 0 || this.sigilAt === tick) barrage.clear();
      const beat = age % 192;
      const color = beat < 96 ? 'white' : 'black';
      this.switchTo(w, color);
      if (tick - this.sigilAt >= 30 && (beat % 96 === 30 || beat % 96 === 59))
        this.fan(w, color, true);
      return;
    }
    if (this.brokenAt >= 0) {
      if (this.brokenAt === tick) barrage.clear();
      if ((tick - this.brokenAt) % 130 === 78) this.fan(w, this.polarity);
      return;
    }
    if (this.phase === 1 && this.hp <= this.maxHp * 0.55) {
      this.phase = 2;
      this.secondAt = tick;
      this.charge = 'idle';
      this.sweepAt = -Infinity;
      this.since = tick;
      barrage.clear();
      w.emit({ type: 'BOSS_PHASE', tick, boss: this.kind, polarity: this.polarity, phase: 2 });
    }
    if (tick < this.groggyUntil) {
      this.sweepAt = -Infinity;
      this.charge = 'idle';
      for (const b of barrage.beams) b.active = false;
      return;
    }
    const age = (tick - this.since) % 816;
    if (age === 32 || age === 92 || age === 378 || age === 697) {
      this.switchTo(w, age === 32 || age === 378 ? 'white' : 'black');
      this.fan(w, this.polarity);
    }
    if (age === 154 || age === 277 || age === 731) {
      this.sweepAngle = this.aim(w);
      this.sweepAt = tick + (age === 277 ? 32 : 48);
    }
    if (tick === this.sweepAt) {
      const dx = w.x - this.x,
        dz = w.z - this.z;
      if (
        Math.hypot(dx, dz) <= sweepReach &&
        dx * Math.sin(this.sweepAngle) - dz * Math.cos(this.sweepAngle) >= 0
      )
        w.defend({ kind: 'slam', damage: this.phase === 2 ? 46 : 37 }, -dx, -dz);
      w.emit({ type: 'SLAM', tick, x: this.x, z: this.z, radius: sweepReach });
    }
    if (this.phase === 2 && age === 415)
      barrage.beams[0]!.aim(w, this.x, this.z, this.aim(w), this.polarity, 65);
    if (age === 535) this.warn(w, 42);
    if (age === 577) this.dash(w);
    if (this.charge === 'rush') this.advanceDash(w, 48);
    else if (
      this.charge === 'idle' &&
      (age < 145 || (age > 222 && age < 271) || (age > 641 && age < 716))
    ) {
      if (Math.hypot(w.x - this.x, w.z - this.z) > 3.4) this.approach(w.x, w.z, 5);
    }
  }
  override defeated(w: World) {
    if (!this.active || w.campaign!.data.bosses.eclipse) return;
    const c = w.campaign!;
    c.update({
      rating: { ...c.data.rating, best: completed(c.data.rating) },
      completions: c.data.completions + 1,
    });
    super.defeated(w);
    c.finaleAt = w.tick;
    w.releases.clear();
  }
}
