import { HZ } from '../../simulation/fixedLoop';
import type { GameEvent } from '../../simulation/events';
import type { World } from '../../simulation/worldRuntime';
import { cues, saberCues, type Cue } from './cues';

export const maxVoices = 8;
const sounds = { ...cues, ...saberCues };

// 접촉음과 스윙의 정점이 지난 뒤에만 여음을 양보한다. 가장 긴 3격은 9틱에 정점이다.
const tailAfter: Partial<Record<Cue, number>> = {
  cool: 0,
  burst: 6,
  brake: 8,
  snap: 10,
  rise: 10,
  slam: 14,
  switch: 13,
  rebound: 10,
  sear: 13,
};

export function panFrom(
  event: GameEvent | { x: number; z: number },
  listener: { x: number; z: number; yaw: number },
) {
  if (!('x' in event)) return 0;
  const dx = event.x - listener.x,
    dz = event.z - listener.z;
  const right = dx * Math.cos(listener.yaw) + dz * Math.sin(listener.yaw);
  return (0.8 * right) / Math.max(2, Math.hypot(dx, dz));
}

// The body takes one recoil. A checked melee strike and a round in
// the back have separate sounds even if the round arrives first.
export function contactPan(e: GameEvent, world: World) {
  if (e.type !== 'HIT' && e.type !== 'BLOCK' && e.type !== 'PIERCE') return panFrom(e, world);
  const reaction = world.fighter.reaction;
  if (!reaction) return;
  const layout = world.field?.layout;
  const ridge = layout?.stageId === 1 && layout.generatorVersion === 6;
  const age = e.tick - reaction.tick;
  const second =
    ridge &&
    age >= 0 &&
    age < 8 &&
    ((reaction.kind === 'BLOCK' &&
      (reaction.source === 'charge' || reaction.source === 'slash') &&
      e.shot &&
      e.type !== 'BLOCK') ||
      (reaction.source === 'projectile' &&
        (reaction.kind === 'HIT' || reaction.kind === 'PIERCE') &&
        e.type === 'BLOCK' &&
        (e.source === 'charge' || e.source === 'slash')));
  if (!second && (reaction.kind !== e.type || reaction.tick !== e.tick)) return;
  if (!ridge || e.incomingAngle === undefined) return 0;
  return 0.764 * Math.sin(e.incomingAngle - world.yaw);
}

export class Voices {
  private last = new Map<Cue, number>();
  private until = new Float64Array(maxVoices);
  private ranks = new Uint8Array(maxVoices);
  private tailAt = new Float64Array(maxVoices);
  private protectUntil = 0;

  clear() {
    this.last.clear();
    this.until.fill(0);
    this.protectUntil = 0;
  }

  release(slot: number) {
    this.until[slot] = 0;
  }

  isTail(slot: number, tick: number) {
    return tick >= this.tailAt[slot]! && tick < this.until[slot]!;
  }

  shouldDuck(tick: number) {
    return tick < this.protectUntil || this.until.every((until) => tick < until);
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
      const current = this.isTail(i, tick) ? 0 : this.ranks[i]!;
      if (current < lowest) {
        lowest = current;
        slot = i;
      }
    }
    if (slot >= 0) {
      this.ranks[slot] = rank;
      this.tailAt[slot] = tick + (tailAfter[cue] ?? Infinity);
      if (rank === 4) this.protectUntil = tick + 12;
      this.until[slot] = tick + Math.ceil((ms * HZ) / 1000);
      this.last.set(cue, tick);
    }
    return slot;
  }
}
