import { mulberry32 } from '../domain/shared/prng';
import { hazards } from '../domain/combat/constants';
import { HZ } from '../simulation/fixedLoop';
import type { World } from '../simulation/worldRuntime';

type GpuResources = { geometries: number; textures: number };

// 정면 양옆의 레인에서 탄을 순환시켜 300발 이동·충돌 검사·그리기 비용을 함께 측정한다.
export function stressScene(world: World, memory: GpuResources) {
  const shots = world.barrage.shots;
  const rand = mulberry32(world.seed);
  let serial = 0;
  const travel = 100;
  const sample = { shots: 0, draws: 0, tick: 0, frames: 0, memory, measure };
  Object.defineProperty(window, '__EOTBIT_SAMPLE__', { value: sample });
  function replenish(initial: boolean) {
    while (shots.count < 300) {
      const remaining = initial ? 1 + Math.floor(rand() * travel) : travel;
      const z = 6 - (remaining * hazards.projectileSpeed) / HZ;
      const x = (serial % 2 === 0 ? 1 : -1) * (1.25 + rand() * 7.6);
      shots.spawn(
        serial % 4 < 2 ? 'white' : 'black',
        x,
        hazards.playerHeight,
        z,
        0,
        0,
        hazards.projectileSpeed,
        hazards.projectileDamage,
        hazards.projectileRadius,
        remaining,
      );
      serial++;
    }
  }
  replenish(true);
  return {
    tick() {
      replenish(false);
    },
    rendered(draws: number) {
      sample.shots = shots.count;
      sample.draws = draws;
      sample.tick = world.tick;
      sample.frames++;
    },
  };
}

declare global {
  interface Window {
    __EOTBIT_SAMPLE__?: {
      shots: number;
      draws: number;
      tick: number;
      frames: number;
      memory: GpuResources;
      measure: typeof measure;
    };
  }
}

function measure(duration: number) {
  return new Promise<{
    intervals: number[];
    minShots: number;
    maxShots: number;
    maxDraws: number;
    peakTick: number;
    framesOver100: number;
    resources: { elapsed: number; geometries: number; textures: number }[];
    visible: boolean;
    elapsed: number;
    ticks: number;
    renders: number;
  }>((resolve) => {
    const intervals = new Float64Array(240 * duration);
    const resources: (GpuResources & { elapsed: number })[] = [];
    let firstTick = 0,
      firstFrame = 0;
    let start = -1,
      prev = 0,
      index = 0,
      minShots = Infinity,
      maxShots = 0,
      maxDraws = 0,
      peakTick = 0,
      framesOver100 = 0,
      visible = true;
    function sample(now: number) {
      const info = window.__EOTBIT_SAMPLE__;
      if (document.hidden || !info) visible = false;
      minShots = Math.min(minShots, info?.shots ?? 0);
      maxShots = Math.max(maxShots, info?.shots ?? 0);
      if (info && info.draws > maxDraws) {
        maxDraws = info.draws;
        peakTick = info.tick;
      }
      if (info && info.draws > 100) framesOver100++;
      if (start < 0) {
        start = now;
        firstTick = info?.tick ?? 0;
        firstFrame = info?.frames ?? 0;
      } else intervals[index++] = now - prev;
      prev = now;
      if (info && (now - start >= resources.length * 10000 || now - start >= duration * 1000))
        resources.push({ elapsed: now - start, ...info.memory });
      if (now - start >= duration * 1000 || index === intervals.length) {
        resolve({
          intervals: Array.from(intervals.subarray(0, index)),
          minShots,
          maxShots,
          maxDraws,
          peakTick,
          framesOver100,
          resources,
          visible,
          elapsed: now - start,
          ticks: (info?.tick ?? 0) - firstTick,
          renders: (info?.frames ?? 0) - firstFrame,
        });
      } else requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  });
}
