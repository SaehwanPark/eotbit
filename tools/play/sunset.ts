import assert from 'node:assert/strict';
import { mkdir, mkdtemp } from 'node:fs/promises';
import { readScenario } from './scenario';
import { PlaySession } from './session';
import { exposure } from './exposure';
import { sunsetSilence, sunsetTicks } from '../../src/domain/progression/story';

const game = new PlaySession();
const cloud = process.argv.includes('--dark') ? 900 : 0;
let folder: string | undefined;
if (process.argv.includes('--frames')) {
  await mkdir('.playtest', { recursive: true });
  folder = await mkdtemp('.playtest/sunset-');
  console.log(folder);
}

const plans = [
  ['duel-14-story', 4802],
  ['sunset-hard', 4390],
  ['sunset-4', 10325],
  ['chapter-7-2026', 15329],
] as const;
try {
  for (const [source, phase] of plans) {
    const { mode, seed, scene, initialSave, steps } = await readScenario(source);
    await game.start(seed, mode, scene, JSON.stringify(initialSave));
    let tick = 0,
      jump = 0,
      where = 0,
      previous: number | undefined;
    const samples: (number | boolean)[][] = [];
    let foot: { x: number; y: number } | undefined;
    let light: number[] | undefined;
    // 재접속 시나리오도 격파까지만 똑같이 진행한다. 그다음 입력 없이 일몰 전체를 관측한다.
    for (const step of steps) {
      if (tick >= phase) break;
      assert(!step.reload);
      if (step.input?.length) await game.input(step.input);
      const stop = Math.min(tick + step.ticks, phase);
      while (tick < stop) {
        const n = Math.min(stop - tick, Math.max(1, phase - 1 - tick));
        const state = await game.observe(n, false, cloud);
        tick += n;
        assert('events' in state && state.tick === tick);
        if (tick === phase - 1) await inspect(-1);
        if (tick === phase) {
          assert.equal(state.sunset, 0);
          await inspect(0);
        }
      }
    }
    assert.equal(tick, phase);
    for (let age = 1; age <= sunsetTicks; age++) {
      const s = await game.observe(1, false, cloud);
      tick++;
      assert('events' in s && s.tick === tick);
      assert.equal(s.sunset, age === sunsetTicks ? null : age);
      await inspect(age);
    }
    async function inspect(age: number) {
      const { y, actor, sun, hand } = await game.page.evaluate(() => {
        const { horizon, rift } = window.__EOTBIT_PLAY__!.inspect();
        return {
          y: horizon?.y,
          actor: rift.find((p) => p.name === 'Actor')?.center.center,
          sun: rift.some((p) => p.name === 'Sun'),
          hand: rift.some((p) => p.name === 'Hand'),
        };
      });
      assert(y !== undefined && Number.isFinite(y) && actor, source + ' ' + tick);
      if (previous !== undefined && Math.abs(y - previous) > jump) {
        jump = Math.abs(y - previous);
        where = age;
      }
      previous = y;
      if (age >= 0 && age < sunsetTicks) assert(sun);
      assert.equal(hand, age >= sunsetSilence && age < sunsetTicks);
      const visible =
        actor.depth > 0 &&
        actor.depth < 1 &&
        actor.x >= 0 &&
        actor.x < 1280 &&
        actor.y >= 0 &&
        actor.y < 720;
      if (age === 321 || age === 322) assert(!visible, '복귀 지점으로 이동 중 노출 ' + tick);
      if (age === sunsetTicks - 1 || age === sunsetTicks) {
        assert(visible);
        if (age === sunsetTicks) {
          assert(foot);
          const delta = Math.hypot(actor.x - foot.x, actor.y - foot.y);
          assert(delta <= 3, '복귀 중 검사 위치 변화 ' + delta + 'px');
        }
        foot = actor;
      }
      if (
        [-1, 0, 40, 78, 138, 210, 270, 321, 322, 371, sunsetTicks - 1, sunsetTicks].includes(age)
      ) {
        const metrics = await exposure(game);
        if (age === 0 || age === sunsetTicks) {
          assert(light);
          for (const i of [0, 1])
            assert(
              Math.abs(metrics[i]! - light[i]!) <= 15,
              '전환 밝기 ' + tick + ' ' + light[i] + ' → ' + metrics[i],
            );
        }
        light = metrics;
        samples.push([
          age,
          Math.round(y * 10) / 10,
          Math.round(actor.x),
          Math.round(actor.y),
          visible,
          ...metrics,
        ]);
        if (folder)
          await game.page.screenshot({ path: folder + '/' + source + '-' + age + '.png' });
      }
    }
    assert(jump > 0 && jump <= 18, '일몰 지평선 이동 ' + jump + 'px @' + where);
    console.log(JSON.stringify({ source, phase, cloud, jump, where, samples }));
  }
} finally {
  await game.stop();
}
