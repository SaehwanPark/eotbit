import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readScenario } from './scenario';
import { PlaySession } from './session';

// 각 봉인을 풀고 몸을 돌리는 구간과 문을 왕복하는 구간에서 매 틱 전경을 확인한다.
const reverse = process.argv.includes('--chime-first');
const full = reverse || process.argv.includes('--all');
const windows = full
  ? ([[1, reverse ? 11671 : 11321]] as const)
  : ([
      [1550, 1670],
      [1750, 1850],
      [2090, 2320],
      [3970, 4290],
      [5950, 6270],
      [7250, 7600],
      [9000, 9450],
      [10800, 11200],
    ] as const);
const cloud = process.argv.includes('--dark') ? 900 : 0;
const verbose = process.argv.includes('--frames');
const game = new PlaySession();
const { seed, mode, scene, steps } = await readScenario(reverse ? 'snow-6' : 'snow-1');
const hash = createHash('sha256');
let tick = 0;
const seen = windows.map(([from, to]) => ({
  from,
  to,
  total: 0,
  covered: 0,
  blocked: 0,
  worst: 0,
  at: 0,
}));
try {
  await game.start(seed, mode, scene);
  for (const step of steps) {
    if (step.reload) break;
    if (step.input) await game.input(step.input);
    const end = tick + step.ticks;
    while (tick < end) {
      const upcoming = seen.find((row) => row.to > tick);
      const next = upcoming ? Math.min(end, Math.max(tick + 1, upcoming.from)) : end;
      const state = await game.observe(next - tick, false, cloud);
      assert('events' in state && state.tick === next);
      tick = next;
      if (!upcoming || tick < upcoming.from) continue;
      const points = await game.page.evaluate(() => window.__EOTBIT_PLAY__!.inspect().snowCover);
      assert(points);
      hash.update(
        JSON.stringify([tick, state.player, state.events, state.camera, state.journey?.seals]),
      );
      const n = points.length;
      upcoming.total++;
      if (!n) continue;
      upcoming.covered++;
      upcoming.blocked += n;
      if (n > upcoming.worst) {
        upcoming.worst = n;
        upcoming.at = tick;
      }
      if (verbose) console.log(tick, points.join(','));
    }
  }
  for (const row of seen) assert.equal(row.total, row.to - row.from + 1);
  console.log(JSON.stringify({ hash: hash.digest('hex'), seen }));
  if (process.argv.includes('--limits'))
    assert(
      seen.every((row) => row.covered === 0),
      '설원 구조물이 검사를 가림',
    );
} finally {
  await game.stop();
}
