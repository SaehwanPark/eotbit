import {
  beat,
  bridgeLane,
  dialSector,
  gear,
  handTouches,
  onCauseway,
  ringBell,
} from '../../domain/world/capital';
import type { Point } from '../../domain/world/graph';
import type { World } from '../worldRuntime';
import type { Support } from '../../domain/world/episodeFloor';

type Zone = 'bridge' | 'monolith' | 'eclipse' | null;
export class Clockwork {
  zone: Zone = null;
  age = -60;
  reverseAt: number | null = null;
  private offset = 0;
  direction = 1;
  // 경고 시점에는 바늘이 계속 전진한다. 회전축에 닿는 위치를 고정하고 기울기만 바꾼다.
  get reversing() {
    return this.reverseAt !== null && this.age < this.reverseAt;
  }
  handAge(ahead = 0) {
    const age = this.age + ahead;
    if (age < 0 || this.reverseAt === null) return age;
    const elapsed = age - this.reverseAt;
    const position = this.offset + this.direction * (age - 2 * Math.max(0, elapsed));
    return ((position % 480) + 480) % 480;
  }
  warnReversal(tick: number) {
    // 체력 전환과 120번째 눈금이 겹쳐도 그 틱의 종은 울리지 않는다.
    if (this.soundedAt === tick) this.soundedAt = -Infinity;
    if (this.reverseAt !== null) {
      this.offset += this.direction * 2 * this.reverseAt;
      this.direction *= -1;
    }
    this.reverseAt = this.age + 60;
  }
  private resetHand() {
    this.offset = 0;
    this.direction = 1;
    this.reverseAt = null;
  }
  lastHit = -Infinity;
  soundedAt = -Infinity;
  reset() {
    this.age = -60;
    this.zone = null;
    this.resetHand();
    this.lastHit = this.soundedAt = -Infinity;
  }
  get timing() {
    return beat(this.age);
  }
  step(w: World) {
    const { field, tick } = w;
    const zone: Zone =
      field!.boss?.kind ?? (w.z < -5 && w.z > -42 && Math.abs(w.x) < 14 ? 'bridge' : null);
    if (zone !== this.zone) {
      this.zone = zone;
      this.resetHand();
      this.age = -60;
      this.lastHit = -Infinity;
    } else if (zone) this.age++;
    if (zone && ringBell(this.age, zone === 'eclipse' && field!.eclipse.phase === 2))
      this.soundedAt = tick;
  }
  hand(w: World) {
    if (
      this.zone !== 'eclipse' ||
      !w.field!.eclipse.active ||
      w.tick - this.lastHit < 60 ||
      w.ground > 0.64
    )
      return;
    const { x, z } = w.field!.eclipse.arena;
    if (handTouches(this.handAge(), w.x - x, w.z - z)) {
      this.lastHit = w.tick;
      w.defend({ kind: 'slam', damage: 18 }, x - w.x, z - w.z);
    }
  }
  causeway(w: World, p: Point) {
    return !!w.campaign?.data.shortcutOpen && onCauseway(p);
  }
  support(w: World, p: Point): Support | null {
    if (this.causeway(w, p)) return { height: 0, fixed: true };
    const lane = bridgeLane(p);
    if (lane)
      return {
        height: this.zone === 'bridge' && this.timing.down === lane ? -Infinity : 0,
        fixed: lane === 'fixed',
      };
    const boss = w.field!.boss;
    if (!boss || this.zone !== boss.kind) return null;
    const s = dialSector(p.x - boss.arena.x, p.z - boss.arena.z, boss.arena.flatRadius - 2);
    return { height: s && s === this.timing.down ? -Infinity : 0, fixed: s === null };
  }
  nearGear(w: World) {
    return (
      w.campaign!.data.bosses.monolith &&
      !w.campaign!.data.shortcutOpen &&
      Math.hypot(w.x - gear.x, w.z - gear.z) < 4.2
    );
  }
  use(w: World) {
    if (!this.nearGear(w)) return false;
    w.campaign!.update({ shortcutOpen: true });
    w.emit({ type: 'SHORTCUT_OPEN', tick: w.tick });
    return true;
  }
}
