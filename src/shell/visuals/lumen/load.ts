import { Vector3 } from 'three';
import { HZ } from '../../../simulation/fixedLoop';
import { shieldRadius, type Cast, type Receiver } from './entry';
import type { Radiance } from './radiance';
import type { Scatter } from './scatter';

// The beam stops at the cap. Currents run across the cap and into the
// steel, with the bright tips sliding along its rim under sustained load.
export function strain(r: Receiver, light: Radiance, spray: Scatter) {
  const previous = new Vector3(),
    point = new Vector3(),
    target = new Vector3();
  const source = new Vector3(),
    normal = new Vector3(),
    splash = new Vector3();
  const up = new Vector3(0, 1, 0);
  function bank(out: Vector3, s: number, time: number) {
    const angle =
      0.317 + 0.102 * s + 0.086 * Math.sin(4.12 * time + 2.24 * s) + 0.041 * Math.sin(9.34 * time);
    const d = shieldRadius * 0.947;
    out.copy(r.apex).addScaledVector(r.right, s * Math.cos(angle) * d);
    out.y -= Math.sin(angle) * d;
    return r.projectile(out, out);
  }
  return {
    drops(cast: Cast, tick: number, age: number, foot?: Vector3) {
      if (!cast.guard) return;
      if (age % 3 === 0) {
        const s = age % 2 ? 1 : -1;
        bank(target, s, tick / HZ);
        normal
          .copy(r.outward)
          .multiplyScalar(0.52)
          .addScaledVector(r.right, s * 0.73);
        normal.y = -0.418;
        spray.shed(target, normal.normalize(), tick, 3, 'gold', 0.875, 1.39);
      }
      if (foot && (age === 0 || age === 5 || age % 11 === 2)) {
        splash.copy(foot).addScaledVector(r.right, 0.094 * Math.sin(tick * 0.13));
        splash.y += 0.009;
        spray.shed(splash, up, tick, age < 6 ? 13 : 4, 'water', age < 6 ? 0.514 : 0.289, 1.24);
      }
    },
    shine(cast: Cast, tick: number) {
      if (cast.warning) return;
      const hue = cast.dark ? 'black' : 'ice';
      source.copy(cast.start).addScaledVector(cast.axis, Math.min(0.516, 0.38 * cast.span));
      spray.flare(source, hue, 1.006, 0.733);
      light.light(source, cast.dark, 1.576, 0.358);
      if (!cast.guard) return;
      const time = tick / HZ;
      const beat = 0.5 + 0.5 * Math.sin(31.807 * time);
      for (const side of [-1, 0, 1]) {
        if (side === 0) target.copy(r.metal);
        else bank(target, side, time);
        const run = side ? 18 : 7;
        const strength = side ? 0.812 + 0.157 * Math.sin(21.13 * time + side) : 1.21;
        previous.copy(cast.end);
        for (let i = 1; i <= run; i++) {
          const u = i / run;
          const peak = Math.sin(Math.PI * u);
          const wave =
            0.043 * Math.sin(11.34 * u + 21 * time + side) +
            0.023 * Math.sin(39.72 * u + 47 * time);
          point.lerpVectors(cast.end, target, u);
          point.y +=
            peak * (wave + (side ? 0.106 : -0.036) + 0.023 * Math.sin(i * 2.316 + 51 * time));
          point.addScaledVector(r.right, peak * wave);
          if (side) r.projectile(point, point);
          spray.streak(point, previous, side ? 0.017 : 0.031, cast.dark ? 2 : 1, strength);
          previous.copy(point);
        }
        if (side) light.light(target, cast.dark, 0.472 * strength, 0.208);
        spray.flare(target, hue, side ? 0.344 + 0.085 * beat : 0.284, strength);
      }
    },
  };
}
