import { mulberry32 } from '../shared/prng';
import type { Spawn } from './placement';

// 편성 난수열을 소비하지 않는다. 한 방향 이동 뒤 잠시 멈춰 반대편을 살핀다.
export function patrolPlan(seed: number, spawn: Spawn) {
  const next = mulberry32(seed ^ Math.imul(spawn.id, 0x9e3779b1));
  const travel = 150 + Math.floor(next() * 60);
  const pause = 44 + Math.floor(next() * 64);
  const period = travel + pause;
  const phase = Math.floor(next() * period * 2);
  const heading =
    spawn.site.kind === 'passage'
      ? Math.atan2(spawn.site.route.from.x - spawn.x, spawn.site.route.from.z - spawn.z)
      : Math.atan2(spawn.site.x - spawn.x, spawn.site.z - spawn.z);
  const radius = { blade: 1.9, beast: 2.3, gunner: 1.15, ram: 0, sentry: 0, elite: 0 }[spawn.role];
  return { period, travel, phase, heading, radius };
}

export function patrolPose(plan: ReturnType<typeof patrolPlan>, tick: number) {
  const { period, travel, phase, heading, radius } = plan;
  const clock = (tick + phase) % (period * 2);
  const sign = clock < period ? 1 : -1;
  const t = clock % period;
  const fraction = Math.min(1, t / travel);
  const distance = sign * radius * (fraction * 2 - 1);
  const turn = Math.max(0, (t - travel) / (period - travel));
  const scan = sign * Math.cos(Math.PI * turn);
  const pulse = Math.sin((Math.PI * clock) / period);
  return {
    dx: Math.cos(heading) * distance,
    dz: -Math.sin(heading) * distance,
    scan,
    pulse,
  };
}
