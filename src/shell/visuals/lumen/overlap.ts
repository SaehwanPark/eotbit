import { Vector3 } from 'three';
import type { ProjectilePool } from '../../../simulation/projectilePool';

// The glass opens at the leading edge as rounds leave the same port.
// A counter has already grown inside its countdown.
export function spreadGlass(travel: number) {
  const t = Math.min(1, travel / 1.98);
  return 0.34 + 0.66 * t * t * (3 - 2 * t);
}

type Sight = { index: number; ray: Vector3; distance: number; radius: number; overlap: number };

// Compare the angular size of the glass with the separation of the
// sightlines, not the spacing in metres. Looking straight down a lane
// can put two very distant shots on top of one another.
export function fanSight(pool: ProjectilePool, travel: Float32Array, eye: Vector3) {
  const order: Sight[] = [];
  for (let i = 0; i < pool.count; i++) {
    const radius = pool.radius[i]!;
    const glass = pool.counter[i] ? radius : radius * spreadGlass(travel[i]!);
    const ray = new Vector3(pool.vx[i], pool.vy[i], pool.vz[i]).setLength(radius - glass);
    ray.x += pool.x[i]! - eye.x;
    ray.y += pool.y[i]! - eye.y;
    ray.z += pool.z[i]! - eye.z;
    const distance = ray.length();
    const size = pool.black[i] || pool.counter[i] || distance <= glass ? 0 : glass / distance;
    const shot = { index: i, ray: ray.normalize(), distance, radius: size, overlap: 0 };
    if (size > 0) {
      for (const other of order) {
        if (!other.radius) continue;
        const spacing = ray.distanceTo(other.ray) / (other.radius + size);
        const t = Math.max(0, Math.min(1, (1 - spacing) / 0.574));
        const near = t * t * (3 - 2 * t);
        shot.overlap = Math.max(shot.overlap, near);
        other.overlap = Math.max(other.overlap, near);
      }
    }
    order.push(shot);
  }
  // Draw rear seeds before the translucent skin ahead. Slot reuse is
  // unrelated to depth. This list never changes the simulation pool.
  return order.sort((a, b) => b.distance - a.distance);
}
