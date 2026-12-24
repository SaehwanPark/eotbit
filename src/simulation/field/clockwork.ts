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
  lastHit = -Infinity;
  soundedAt = -Infinity;
  reset() {
    this.age = -60;
    this.zone = null;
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
    if (handTouches(this.age, w.x - x, w.z - z)) {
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
