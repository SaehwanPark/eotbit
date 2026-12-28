import { Group, Vector3, type Scene } from 'three';
import { HZ } from '../../../simulation/fixedLoop';
import type { ProjectilePool } from '../../../simulation/projectilePool';
import { heads } from './heads';
import { fanSight, spreadGlass } from './overlap';
import { filaments } from './filaments';
import type { Radiance } from './radiance';

// Slot numbers cannot identify a projectile. The simulation fills empty
// slots from the tail. Follow its previous position across that swap so
// a fresh round never inherits another round's wake.
export class Passage {
  private last = -Infinity;
  private moved = new Map<string, number>();
  readonly length: Float32Array;
  constructor(private readonly pool: ProjectilePool) {
    this.length = new Float32Array(pool.capacity);
  }
  update(tick: number) {
    if (tick === this.last) return;
    if (tick !== this.last + 1) this.moved.clear();
    const next = new Map<string, number>();
    const q = this.pool;
    for (let i = 0; i < q.count; i++) {
      const a = q.prevX[i]!,
        b = q.prevY[i]!,
        c = q.prevZ[i]!;
      const x = q.x[i]!,
        y = q.y[i]!,
        z = q.z[i]!;
      const before = this.moved.get([a, b, c].join()) ?? 0;
      const step = Math.hypot(x - a, y - b, z - c);
      const value = step > 0 ? before + step : 0;
      next.set([x, y, z].join(), value);
      this.length[i] = value;
    }
    this.last = tick;
    this.moved = next;
  }
}

export type Body = {
  p: Vector3;
  velocity: Vector3;
  dark: boolean;
  r: number;
  travel: number;
  load: number;
  time: number;
  focus: boolean;
  counter?: boolean;
  overlap?: number;
};

export function flight(scene: Scene, capacity: number, light: Radiance) {
  const root = new Group();
  root.name = 'WindriseFlight';
  scene.add(root);
  const white = heads(root, false, capacity),
    black = heads(root, true, capacity);
  const hair = filaments(root, capacity);
  const axis = new Vector3();
  const centre = new Vector3();
  return {
    root,
    reset() {
      white.reset();
      black.reset();
      hair.reset();
    },
    add({ p, velocity, dark, r, travel, load, time, focus, counter, overlap = 0 }: Body) {
      const speed = velocity.length();
      const phase = time * 2.67 + velocity.x * 0.512 + velocity.z * 0.384;
      const part = counter ? 1 : spreadGlass(travel);
      const size = r * part;
      axis.copy(velocity).normalize();
      centre.copy(p).addScaledVector(axis, r - size);
      (dark ? black : white).place(centre, size, phase, load, axis, overlap);
      const distance = Math.max(0.0, Math.min(speed * (0.174 + 0.044 * load), travel - r * 0.56));
      hair.place(centre, axis, dark, size, distance, phase, load, overlap);
      if (focus)
        light.light(
          centre,
          dark,
          (dark ? 2.91 : 2.32) * part * (0.831 + 0.577 * load) * (1 - 0.655 * overlap),
          size * 0.821,
        );
    },
    finish() {
      white.finish();
      black.finish();
      hair.finish();
    },
  };
}

export function barrage(scene: Scene, pool: ProjectilePool, light: Radiance) {
  const traces = new Passage(pool);
  const draw = flight(scene, pool.capacity, light);
  const p = new Vector3(),
    velocity = new Vector3();
  return {
    step: (tick: number) => traces.update(tick),
    update(
      tick: number,
      active: boolean,
      eye: Vector3,
      incoming: { index: number; near: number } | undefined,
      opening = false,
    ) {
      draw.root.visible = active && pool.count > 0;
      if (!draw.root.visible) return;
      draw.reset();
      const fan = opening && pool.count > 1 ? fanSight(pool, traces.length, eye) : undefined;
      for (let slot = 0; slot < pool.count; slot++) {
        const i = fan?.[slot]?.index ?? slot;
        p.set(pool.x[i]!, pool.y[i]!, pool.z[i]!);
        velocity.set(pool.vx[i]!, pool.vy[i]!, pool.vz[i]!);
        const load = i === incoming?.index ? incoming.near : 0;
        draw.add({
          p,
          velocity,
          dark: !!pool.black[i],
          r: pool.radius[i]!,
          travel: traces.length[i]!,
          counter: !!pool.counter[i],
          overlap: fan?.[slot]?.overlap ?? 0,
          load,
          time: tick / HZ,
          focus: p.distanceToSquared(eye) < 17 * 17,
        });
      }
      draw.finish();
    },
  };
}
