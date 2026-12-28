import type { Corner } from './joints';
import type { Fragment } from './remains';
import { ramp } from './range';

class Cells<T> {
  private rows = new Map<string, T[]>();
  set(x0: number, x1: number, z0: number, z1: number, p: T) {
    for (let z = Math.floor(z0); z <= Math.floor(z1); z++)
      for (let x = Math.floor(x0); x <= Math.floor(x1); x++) {
        const key = x + ',' + z;
        if (!this.rows.has(key)) this.rows.set(key, []);
        this.rows.get(key)!.push(p);
      }
  }
  at(x: number, z: number) {
    return this.rows.get(Math.floor(x) + ',' + Math.floor(z));
  }
}

// The irregular worn rim is shared by the flags and the grass. Test
// the radius of a bunch, so even the outside roots have purchase.
function inside(loop: Corner[], x: number, z: number, r: number) {
  let odd = false;
  for (let i = 0; i < loop.length; i++) {
    const a = loop[i]!,
      b = loop[(i + 1) % loop.length]!;
    const u = b.x - a.x,
      v = b.z - a.z,
      dx = x - a.x,
      dz = z - a.z;
    if (a.z > z !== b.z > z && dx < (dz * u) / v) odd = !odd;
    const t = Math.max(0, Math.min(1, (dx * u + dz * v) / (u * u + v * v || 1)));
    if ((dx - t * u) ** 2 + (dz - t * v) ** 2 < r * r) return true;
  }
  return odd;
}

export class FlagBed {
  private edges = new Cells<Corner[]>();
  trace(loop: Corner[]) {
    const u = loop.map((p) => p.x),
      v = loop.map((p) => p.z);
    this.edges.set(
      Math.min(...u) - 0.32,
      Math.max(...u) + 0.32,
      Math.min(...v) - 0.32,
      Math.max(...v) + 0.32,
      loop,
    );
  }
  free(x: number, z: number, r: number) {
    return !this.edges.at(x, z)?.some((loop) => inside(loop, x, z, r));
  }
}

export function shelter(rocks: Fragment[]) {
  const base = new Cells<Fragment>();
  for (const p of rocks) {
    if (p.radius < 0.143 || p.y + p.height < -0.36) continue;
    const size = 1.45 * p.radius;
    base.set(p.x - size, p.x + size, p.z - size, p.z + size, p);
  }
  return (x: number, z: number) => {
    const faces = base.at(x, z);
    let cover = 0;
    if (faces)
      for (const p of faces) {
        const reach = Math.hypot(x - p.x, z - p.z) / p.radius;
        cover = Math.max(
          cover,
          ramp(1.436, 0.443, reach) * (0.282 + 0.367 * ramp(0, 0.74, p.height)),
        );
      }
    return 1 - cover;
  };
}
