import { beat, bridgeLane } from '../../domain/world/capital';
import { incline, mirror, riftHeight, riftZone } from '../../domain/world/rift';
import type { World } from '../worldRuntime';
import type { Point } from '../../domain/world/graph';

export class Rift {
  zone: ReturnType<typeof riftZone> | null = null;
  age = -60;
  aligned = false;
  enteredAt = -Infinity;

  reset() {
    this.zone = null;
    this.aligned = false;
    this.age = -60;
  }
  get timing() {
    return beat(this.age);
  }
  step(w: World) {
    const zone = riftZone(w);
    if (zone !== this.zone) {
      this.zone = zone;
      this.enteredAt = w.tick;
      const action = w.fighter.action.kind;
      if (action === 'RELEASE_RANGED' || action === 'RELEASE_MELEE')
        w.fighter.action = { kind: 'LOCOMOTION' };
      this.age = -60;
      this.aligned = false;
      w.barrage.clear();
      w.releases.clear();
      w.locked = null;
      w.field!.lastAbsorb = w.field!.lastRelease = -Infinity;
    }
    if (zone === 'slope' && w.z <= incline - 5) this.age++;
  }
  support(p: Point) {
    const lane = bridgeLane({ ...p, z: p.z - incline });
    if (!lane) return null;
    return {
      height: this.zone === 'slope' && this.timing.down === lane ? -Infinity : riftHeight(p.z),
      fixed: lane === 'fixed',
    };
  }
  use(w: World) {
    if (w.campaign!.data.mirror) return false;
    const lens = mirror[Number(this.aligned)]!;
    if (Math.hypot(w.x - lens.x, w.z - lens.z) > 2.1) return false;
    if (w.fighter.polarity === lens.color) {
      if (this.aligned) w.campaign!.update({ mirror: true });
      this.aligned = true;
    }
    return true;
  }
}
