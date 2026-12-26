import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { sight } from '../../src/domain/world/gorge';
import { readScenario } from './scenario';
import { PlaySession } from './session';

// 갱도 진입, 해방, 시야 밖 경고, 두 번의 균열 시작과 끝을 실제 저장에서 연속 확인한다.
const { seed, mode, scene, initialSave, steps } = await readScenario('chapter-3-2026');
const game = new PlaySession();
const digest = createHash('sha256');
const cloud = process.argv.includes('--dark') ? 900 : 0;
const windows = [
  [919, 945],
  [1681, 1733],
  [1816, 1864],
  [1935, 1941],
  [7329, 7384],
  [9863, 9929],
  [10265, 10442],
  [11165, 11336],
] as const;
const samples = windows.flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i));
const marks: number[][] = [];
const change: (number | string)[][] = [];
let prev = '',
  tick = 0,
  at = 0,
  lanes = 0,
  ring = 0,
  off = 0,
  hidden = 0;
try {
  await game.start(seed, mode, scene, JSON.stringify(initialSave));
  for (const step of steps) {
    if (at === samples.length) break;
    assert(!step.reload);
    if (step.input) await game.input(step.input);
    const end = tick + step.ticks;
    while (tick < end && at < samples.length) {
      const next = Math.min(end, samples[at]!);
      const state = await game.observe(next - tick, false, cloud);
      tick = next;
      assert('events' in state && state.tick === tick);
      digest.update(JSON.stringify([state.player, state.events, state.field]));
      if (samples[at] !== tick) continue;
      at++;
      const obs = await game.page.evaluate(() => {
        const { signals, mine } = window.__EOTBIT_PLAY__!.inspect();
        const rims = signals
          .filter((s) => s.name === 'ChargeSignal')
          .map(
            (s) =>
              s.rim.filter(
                ({ center: p }) =>
                  p.depth >= -1 && p.depth <= 1 && p.x >= 0 && p.x < 1280 && p.y >= 0 && p.y < 720,
              ).length,
          );
        const directions = Array.from(
          document.querySelectorAll<HTMLElement>('.threats i'),
          (m, i) => (m.hidden ? null : [i, m.className]),
        ).filter((m) => m !== null);
        return { rims, directions, mine };
      });
      const { mine, rims, directions } = obs;
      assert(mine);
      const side = directions.filter(([, kind]) => String(kind).startsWith('charge'));
      if (side.length) {
        off++;
        for (const [i] of side) marks.push([tick, Number(i)]);
      }
      if (rims.some((n) => n > 0)) ring++;
      if (rims.some((n) => n === 0)) hidden++;
      const radius = sight(state.player.polarity, tick, mine.absorb, mine.release);
      assert(Math.abs(mine.torch - Math.hypot(radius, 1.7)) < 1e-5, '빛 도달 거리 ' + tick);
      const active = mine.cracks
        .map((c, index) => ({ ...c, index }))
        .filter((c) => tick >= c.at - 75 && tick <= c.at + 6);
      assert.equal(mine.lanes.length, active.length, '균열 수 ' + tick);
      for (const c of active) {
        const lane: (typeof mine.lanes)[number] | undefined = mine.lanes.find(
          (l) => l.index === c.index,
        );
        assert(lane);
        assert(
          Math.abs(lane.x - c.x) < 1e-6 &&
            Math.abs(lane.z - c.z) < 1e-6 &&
            Math.abs(lane.angle - c.angle) < 1e-6,
        );
        assert.equal(lane.width, 1.72);
        assert.equal(lane.length, 48);
        lanes++;
      }
      digest.update(
        JSON.stringify([tick, mine.cracks, mine.release, mine.absorb, rims, directions]),
      );
      const key = JSON.stringify([
        state.player.z < -60,
        state.player.polarity,
        radius === 52,
        rims.map((n) => (n === 56 ? 'full' : n ? 'edge' : 'out')),
        directions,
        active.map((c) => (c.at <= tick ? 'hit' : 'warn')),
      ]);
      if (prev !== key) {
        change.push([tick, +mine.ambient.toFixed(3), +radius.toFixed(2), key]);
        prev = key;
      }
    }
  }
  console.log(
    JSON.stringify({ tick, at, lanes, ring, off, hidden, marks, hash: digest.digest('hex') }),
  );
  if (process.argv.includes('--frames')) for (const row of change) console.log(...row);
  assert.equal(at, samples.length);
  assert.equal(lanes, 164);
  assert.equal(ring, 188);
  assert.deepEqual(
    marks,
    Array.from({ length: 5 }, (_, i) => [7363 + i, 10]),
  );
} finally {
  await game.stop();
}
