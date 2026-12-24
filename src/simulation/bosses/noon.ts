import { reversal, sweepRotation } from '../../domain/bosses/final';
import { hazards } from '../../domain/combat/constants';
import { opposite } from '../../domain/combat/polarity';
import type { World } from '../worldRuntime';
import { Eclipse } from './eclipse';

export class Noon extends Eclipse {
  private since = 0;
  haloGap = 0;
  haloAt = -Infinity;
  private rotation = 0;
  reversing = false;
  turnAngle = 0;
  override reset() {
    super.reset();
    this.haloGap = this.rotation = this.turnAngle = 0;
    this.haloAt = -Infinity;
    this.reversing = false;
  }
  protected override begin(w: World) {
    super.begin(w);
    this.since = w.tick;
    this.haloAt = -Infinity;
  }

  // 한 번 예고한 통로는 광륜 전체가 지나갈 때까지 같은 방향을 유지한다.
  private halo(w: World) {
    for (let j = 2; j <= 34; j++) {
      const a = this.haloGap + (Math.PI * j) / 18;
      this.shoot(w, this.x, this.z, a, 10, 16, this.polarity);
    }
    w.emit({ type: 'VOLLEY', x: this.x, z: this.z, tick: w.tick, polarity: this.polarity });
  }

  private returning(w: World) {
    const a = this.aim(w);
    for (let i = -3; i <= 3; i++) {
      const angle = a + 0.37 * i;
      w.barrage.shots.spawn(
        i % 2 ? opposite(this.polarity) : this.polarity,
        this.x,
        this.ground + hazards.playerHeight,
        this.z,
        Math.sin(angle) * 13,
        0,
        -Math.cos(angle) * 13,
        17,
        0.17,
        310,
        0,
        true,
      );
    }
    w.emit({ type: 'VOLLEY', tick: w.tick, x: this.x, z: this.z, polarity: this.polarity });
  }

  override think(w: World) {
    const { tick, barrage } = w;
    if (this.phase === 1 && this.hp <= this.maxHp * 0.56) {
      this.phase = 2;
      this.since = tick;
      this.polarity = opposite(this.polarity);
      this.haloAt = -Infinity;
      barrage.clear();
      w.emit({ type: 'BOSS_PHASE', tick, phase: 2, polarity: this.polarity, boss: this.kind });
    }
    const beat = (tick - this.since) % 600;
    const beam = barrage.beams[0]!;
    if (tick < this.groggyUntil) {
      for (const b of barrage.beams) b.active = false;
      return;
    }
    const extra = this.hard && this.phase === 2;
    if (extra && beat === 0) {
      this.extensionAt ??= tick;
      this.chain(w, '회전 반전');
      this.cue = '';
    }
    if (beat === 1) {
      this.haloGap = this.aim(w) + 0.54;
      this.haloAt = tick;
    }
    if (beat === 53 || beat === 92 || beat === 130) this.halo(w);
    if (beat === 166) {
      this.rotation = this.aim(w) - 0.64;
      beam.aim(w, this.x, this.z, this.rotation, this.polarity, 146);
    }
    if (beam.active && tick >= beam.firesAt) {
      const elapsed = tick - beam.firesAt;
      const angle = sweepRotation(this.rotation, elapsed, extra);
      if (extra) {
        this.turnAngle = sweepRotation(this.rotation, reversal.turn, true);
        this.reversing = elapsed >= reversal.turn - reversal.warning && elapsed < reversal.turn;
        this.cue = this.reversing
          ? '금빛 선에서 회전 반전  ↶'
          : elapsed >= reversal.turn && elapsed < 130
            ? '빔 역회전  ↶'
            : '';
      }
      beam.endX = beam.x + Math.sin(angle) * 30;
      beam.endZ = beam.z - Math.cos(angle) * 30;
    }
    if (beat === 370) {
      this.polarity = opposite(this.polarity);
      w.emit({
        type: 'BOSS_SWITCH',
        tick,
        phase: this.phase,
        boss: this.kind,
        polarity: this.polarity,
      });
      if (this.phase === 2) this.returning(w);
      else w.barrage.volley(w, this.x, this.z, this.aim(w), this.polarity, 4);
    }
    if (this.phase === 2 && (beat === 409 || beat === 464)) {
      const sign = beat === 409 ? 1 : -1;
      const x = this.x + sign * 5;
      barrage.beams[sign === 1 ? 1 : 2]!.aim(
        w,
        x,
        this.z,
        Math.atan2(w.x - x, this.z - w.z),
        sign === 1 ? this.polarity : opposite(this.polarity),
        46,
      );
    }
    if (beat === 535) w.barrage.volley(w, this.x, this.z, this.aim(w), this.polarity, 3);
  }

  override defeated(w: World) {
    if (!this.active) return;
    this.active = false;
    this.charge = 'idle';
    w.barrage.clear();
    w.releases.clear();
    const c = w.campaign!;
    if (c.data.night) return;
    const activated = c.data.activated;
    c.update({
      night: true,
      checkpoint: 'threshold',
      activated: activated.includes('threshold') ? activated : [...activated, 'threshold'],
    });
    c.sunsetAt = w.tick;
    w.emit({ type: 'BOSS_DEFEATED', boss: this.kind, tick: w.tick });
  }
}
