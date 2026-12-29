import type { Recording } from './fieldReplay';
import { mulberry32 } from '../domain/shared/prng';
import { hazards } from '../domain/combat/constants';
import { HZ } from '../simulation/fixedLoop';
import type { World } from '../simulation/worldRuntime';

type GpuResources = { geometries: number; textures: number };
type ResourceSample = GpuResources & {
  elapsed: number;
  tick: number;
  hp: number;
  heals: number;
  resonance: number;
  clears: number;
};

// 정면 양옆의 레인에서 탄을 순환시켜 300발 이동·충돌 검사·그리기 비용을 함께 측정한다.
export function stressScene(
  world: World,
  memory: GpuResources,
  scene: 'field' | 'diagnostic-shots' | 'diagnostic-duel',
) {
  const shots = world.barrage.shots;
  const rand = mulberry32(world.seed);
  let serial = 0;
  const travel = 100;
  const sample: NonNullable<Window['__EOTBIT_SAMPLE__']> = {
    // 필드의 낮밤과 적의 공격 순서가 준비 시간에 따라 바뀌지 않도록 첫 입력과 함께 출발한다.
    waiting: scene === 'field',
    shots: 0,
    draws: 0,
    tick: 0,
    frames: 0,
    memory,
    measure,
    hp: 0,
    heals: 0,
    clears: 0,
    resonance: 0,
    tickShots() {
      if (scene === 'diagnostic-shots') replenish(false);
    },
    rendered(draws) {
      sample.shots = shots.count;
      sample.draws = draws;
      sample.tick = world.tick;
      sample.frames++;
      sample.hp = world.fighter.hp;
      sample.heals = world.rewards.heals;
      sample.resonance = world.rewards.resonance;
      sample.clears = world.campaign?.data.clears ?? 0;
    },
  };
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
  if (scene === 'diagnostic-shots') replenish(true);
  return sample;
}

declare global {
  interface Window {
    __EOTBIT_SAMPLE__?: {
      waiting: boolean;
      intervals?: Float64Array;
      shots: number;
      draws: number;
      tick: number;
      frames: number;
      hp: number;
      heals: number;
      resonance: number;
      clears: number;
      seek?: (ticks: number) => void;
      beforeStep?: () => void;
      recording?: Recording;
      returned?: (
        raf: number,
        entered: number,
        stepped: number,
        returned: number,
        draws: number,
      ) => void;
      tickShots: () => void;
      rendered: (draws: number) => void;
      memory: GpuResources;
      measure: typeof measure;
    };
  }
}

function measure(duration: number) {
  return new Promise<{
    stalls: { elapsed: number; tick: number; ms: number }[];
    minShots: number;
    maxShots: number;
    maxDraws: number;
    peakTick: number;
    framesOver100: number;
    resources: ResourceSample[];
    visible: boolean;
    elapsed: number;
    ticks: number;
    renders: number;
  }>((resolve) => {
    const intervals = new Float64Array(240 * duration);
    const stalls: { elapsed: number; tick: number; ms: number }[] = [];
    const resources: ResourceSample[] = [];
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
        if (info) info.waiting = false;
      } else {
        const ms = now - prev;
        intervals[index++] = ms;
        if (ms >= 50 && info) stalls.push({ elapsed: now - start, tick: info.tick, ms });
      }
      prev = now;
      const done = now - start >= duration * 1000 || index === intervals.length || !!info?.clears;
      if (info && (now - start >= resources.length * 10000 || done))
        resources.push({
          elapsed: now - start,
          tick: info.tick,
          ...info.memory,
          hp: info.hp,
          heals: info.heals,
          resonance: info.resonance,
          clears: info.clears,
        });
      if (done) {
        // 긴 배열을 Playwright로 직렬화하는 비용은 마지막 힙 표본과 GC에서 제외한다.
        if (info) info.intervals = intervals.subarray(0, index);
        resolve({
          stalls,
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
