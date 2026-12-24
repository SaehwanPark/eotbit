import { bridgeLane, onCauseway, gear } from '../domain/world/capital';
import { incline, sealZ } from '../domain/world/rift';
import type { Point } from '../domain/world/graph';
import { counterPlan } from '../domain/combat/counter';
import { hazards } from '../domain/combat/constants';
import type { Polarity } from '../domain/combat/polarity';
import type { FieldEnemy } from './field/fieldEnemy';
import type { World } from './worldRuntime';
import type { ProjectilePool } from './projectilePool';

interface Orb {
  x: number;
  y: number;
  z: number;
  polarity: Polarity;
  due: number;
  started: number;
  remaining: number;
  interval: number;
  gauge: number;
  damage: number;
}

// 마지막 적의 탄은 전투장에 남긴다. 이동 전용 발판·봉인·비석까지 추적하지 않는다.
function protectedArea(w: World, p: Point) {
  const f = w.field!;
  if (f.stones.some((s) => (s.x - p.x) ** 2 + (s.z - p.z) ** 2 <= 4.5 ** 2)) return true;
  if (f.traversal.section(p)) return true;
  if (f.snow) return p.z >= -125;
  if (f.clockwork)
    return !!bridgeLane(p) || onCauseway(p) || Math.hypot(p.x - gear.x, p.z - gear.z) < 4.2;
  if (f.rift) return p.z <= incline - 5 && p.z >= sealZ - 60;
  return false;
}

// 죽은 적의 정면에서 시작해 좌우로 탐색한다. 가림 경계 너머나 다른 층으로 옮기지 않는다.
function place(w: World, e: FieldEnemy, pending: readonly Orb[]) {
  const field = w.field!;
  const facing = Math.atan2(w.x - e.x, w.z - e.z);
  for (const angle of [0, 1.05, -1.05, 1.57, -1.57, 2.1, -2.1, Math.PI]) {
    const x = e.x + Math.sin(facing + angle) * 2.5,
      z = e.z + Math.cos(facing + angle) * 2.5;
    if (
      Math.hypot(x - w.x, z - w.z) < 2 ||
      !field.canStand(x, z, 0.35) ||
      protectedArea(w, { x, z })
    )
      continue;
    const ground = field.traversal.surface(w, { x, z }, e);
    if (
      !Number.isFinite(ground) ||
      Math.abs(ground - e.ground) > 1.2 ||
      !field.traversal.clear(e, { x, z, ground })
    )
      continue;
    if (pending.some((o) => Math.hypot(o.x - x, o.z - z) < 0.75)) continue;
    return { x, y: ground + hazards.playerHeight, z };
  }
  return null;
}

export class Counters {
  readonly pending: Orb[] = [];
  schedule(w: World, e: FieldEnemy) {
    const c = w.campaign!.data;
    if (e.directKill !== w.tick) return;
    const order = this.pending.filter((o) => o.started === w.tick).length;
    const plan = counterPlan(c.rating.difficulty, e.spawn.role === 'elite', order);
    if (!plan) return;
    const p = protectedArea(w, w) ? null : place(w, e, this.pending);
    const tick = w.tick,
      polarity = e.polarity;
    if (!p) {
      w.emit({ type: 'COUNTER_SKIPPED', tick, target: e.id });
      return;
    }
    const due = tick + plan.delay;
    this.pending.push({
      ...p,
      polarity,
      due,
      started: tick,
      remaining: plan.count,
      interval: plan.interval,
      gauge: plan.gauge,
      damage: plan.damage,
    });
    w.emit({ type: 'COUNTER_WARNING', tick, polarity, ...p, due, count: plan.count, target: e.id });
  }
  clear(shots: ProjectilePool) {
    this.pending.length = 0;
    for (let i = shots.count - 1; i >= 0; i--) if (shots.counter[i]) shots.remove(i);
  }
  update(w: World, shots: ProjectilePool) {
    if (!w.field || w.field.boss || (!shots.count && !this.pending.length)) return;
    if (protectedArea(w, w)) {
      this.clear(shots);
      return;
    }
    for (let i = 0; i < this.pending.length;) {
      const o = this.pending[i]!;
      if (w.tick < o.due) {
        i++;
        continue;
      }
      const { x, y, z, polarity } = o;
      const dx = w.x - x,
        dy = w.ground + hazards.playerHeight - y,
        dz = w.z - z;
      const speed = 10 / Math.max(0.001, Math.hypot(dx, dy, dz));
      const vx = dx * speed,
        vy = dy * speed,
        vz = dz * speed;
      if (shots.spawn(polarity, x, y, z, vx, vy, vz, o.damage, 0.2, 144)) {
        shots.counter[shots.count - 1] = o.gauge;
        w.emit({ type: 'COUNTER_FIRE', tick: w.tick, x, y, z, vx, vy, vz, polarity });
      }
      if (--o.remaining === 0) this.pending.splice(i, 1);
      else {
        o.due += o.interval;
        i++;
      }
    }
  }
}
