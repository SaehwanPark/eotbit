import {
  farStone,
  handle,
  lightPath,
  mirrors,
  nextNote,
  receiver,
  sealSites,
  seals,
  shrine,
  type Seal,
} from '../../domain/world/snow';
import type { Point } from '../../domain/world/graph';
import type { World } from '../worldRuntime';

export class Snowfield {
  turns = [0, 0];
  note = 0;
  lastMistake = -Infinity;
  lastSeal = -Infinity;
  reset() {
    this.turns = [0, 0];
    this.note = 0;
    this.lastMistake = this.lastSeal = -Infinity;
  }
  private solve(w: World, id: Seal) {
    const c = w.campaign!;
    if (c.data.seals?.includes(id)) return;
    c.update({ seals: [...(c.data.seals ?? []), id] });
    this.lastSeal = w.tick;
  }
  get beam() {
    return lightPath(this.turns);
  }
  target(w: World) {
    const c = w.campaign!.data;
    const collected = c.seals ?? [];
    const graph = w.field!.layout.graph;
    if (w.z < -113) return;
    if (c.bosses.monolith && collected.length === 3) {
      if (Math.abs(w.x) > 24 || w.z > -30) return graph.sites[4];
      return graph.sites[w.z <= -85 ? 1 : 5];
    }
    if (!c.bosses.monolith && collected.length >= 2) return graph.sites[4];
    const room =
      seals.find((s) => !collected.includes(s) && w.field!.current.id === sealSites[s]) ??
      seals.find((s) => !collected.includes(s));
    if (room) {
      if (Math.abs(w.x) > 26 && graph.sites[sealSites[room]]!.x * w.x <= 0) return graph.sites[4];
      if (w.z > 16 && room !== 'chime') return graph.sites[0];
      if (w.z > -28 && w.z <= 16 && room !== 'chime') return graph.sites[4];
      if (room === 'chime' && w.z < -20) return graph.sites[0];
      return graph.sites[sealSites[room]];
    }
    return graph.sites[4];
  }
  nearby(w: World) {
    const close = (p: Point) => Math.hypot(w.x - p.x, w.z - p.z) < 3.7;
    if (close(handle)) return 'reset';
    if (close(mirrors[0])) return 0;
    if (close(mirrors[1])) return 1;
    if (close(farStone)) return 'switch';
    if (close(shrine)) return 'chime';
    return null;
  }
  use(w: World) {
    const key = this.nearby(w);
    if (key === null) return false;
    const done = w.campaign!.data.seals ?? [];
    if (typeof key === 'number' || key === 'reset') {
      if (done.includes('reflection')) return true;
      if (key === 'reset') this.turns = [0, 0];
      else this.turns[key] = (this.turns[key]! + 1) % 4;
      if (this.beam.at(-1) === receiver) this.solve(w, 'reflection');
    } else if (!done.includes(key)) {
      if (key === 'switch') {
        if (w.fighter.polarity === 'white') this.solve(w, key);
        else this.lastMistake = w.tick;
      } else {
        this.note = nextNote(this.note, w.fighter.polarity);
        if (!this.note) this.lastMistake = w.tick;
        if (this.note === 3) this.solve(w, key);
      }
    }
    return true;
  }
}
