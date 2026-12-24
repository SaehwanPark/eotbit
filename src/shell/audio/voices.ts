import { HZ } from '../../simulation/fixedLoop';
import type { GameEvent } from '../../simulation/events';
import { cues, saberCues, type Cue } from './cues';

export const maxVoices = 8;
const sounds = { ...cues, ...saberCues };

export function panFrom(event: GameEvent, listener: { x: number; z: number; yaw: number }) {
  if (!('x' in event)) return 0;
  const dx = event.x - listener.x,
    dz = event.z - listener.z;
  const right = dx * Math.cos(listener.yaw) + dz * Math.sin(listener.yaw);
  return (0.8 * right) / Math.max(2, Math.hypot(dx, dz));
}

export class Voices {
  private last = new Map<Cue, number>();
  private until = new Float64Array(maxVoices);
  private ranks = new Uint8Array(maxVoices);

  clear() {
    this.last.clear();
    this.until.fill(0);
  }

  take(cue: Cue, tick: number) {
    const [ms, interval, rank] = sounds[cue];
    const previous = this.last.get(cue);
    if (previous !== undefined && tick - previous < interval) return -1;
    // 비어 있는 곳이 없으면 더 낮은 우선순위의 소리만 교체한다.
    let slot = -1,
      lowest: number = rank;
    for (let i = 0; i < maxVoices; i++) {
      if (tick >= this.until[i]!) {
        slot = i;
        break;
      }
      if (this.ranks[i]! < lowest) {
        lowest = this.ranks[i]!;
        slot = i;
      }
    }
    if (slot >= 0) {
      this.ranks[slot] = rank;
      this.until[slot] = tick + Math.ceil((ms * HZ) / 1000);
      this.last.set(cue, tick);
    }
    return slot;
  }
}
