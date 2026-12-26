import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readScenario } from './scenario';
import { PlaySession } from './session';
import { projectedShots, measureVolley } from './shotContrast';
import { quality } from './display';

// 겹쳐 쏘는 네 줄의 탄막에서 같은 탄의 24방향 중심과 외곽이 연속해서 읽히는지 비교한다.
const game = new PlaySession();
const dark = process.argv.includes('--dark') ? 900 : 0;
const series = [
  10094, 10106, 10118, 10130, 10142, 10154, 10166, 10167, 10171, 10178, 10190, 10202, 10214, 10221,
  10226, 10238, 10250, 10262, 10274, 10286, 10298, 10310, 10322, 10334, 10346, 10358, 10370, 10382,
];
async function session(side: boolean) {
  const source = side ? 'episode-1-2026-side' : 'episode-1-2026';
  const { seed, mode, scene, initialSave, steps } = await readScenario(source);
  // 시드 2026 곁길은 기사전이 주 경로보다 475틱 늦다.
  const times = series.map((t) => t + (side ? 475 : 0));
  await game.start(seed, mode, scene, JSON.stringify(initialSave));
  const digest = createHash('sha256');
  let tick = 0;
  const frames = [];
  for (const step of steps) {
    if (tick >= times.at(-1)!) break;
    assert(!step.reload);
    if (step.input) await game.input(step.input);
    const end = tick + step.ticks;
    for (const next of [...times.filter((t) => t > tick && t < end), end]) {
      const state = await game.observe(next - tick, false, dark);
      tick = next;
      if (!times.includes(tick)) continue;
      assert('hazards' in state && state.tick === tick);
      const points = await projectedShots(game.page);
      const { samples, gaps } = await measureVolley(game.page, points);
      digest.update(JSON.stringify([state, points]));
      // 실제 픽셀 기준은 nextShot.ts와 같다. 탄 인덱스와 위치는 digest에 포함한다.
      const scores = samples.map((s) => (s.core >= 16 && s.outline >= 12 ? '1' : '0')).join('');
      frames.push({
        tick,
        scores,
        pairs: gaps.length,
        centers: gaps.filter((p) => p.centers).length,
        separated: gaps.filter((p) => p.centers && p.gap >= 44).length,
        ...(process.argv.includes('--pairs') ? { gaps } : {}),
        total: state.hazards.shots,
        readable: scores.replaceAll('0', '').length,
        visible: scores.length,
        white: samples.filter((p) => !p.black).length,
        whiteOutline: samples.filter((p) => !p.black).reduce((n, p) => n + p.outline, 0),
        blackOutline: samples.filter((p) => p.black).reduce((n, p) => n + p.outline, 0),
      });
    }
  }
  assert.deepEqual(
    frames.map((f) => f.tick),
    times,
  );
  const samples = frames.map((f) => f.scores).join('');
  console.log(
    JSON.stringify({
      source,
      quality,
      digest: digest.digest('hex'),
      total: samples.length,
      readable: samples.replaceAll('0', '').length,
      frames,
    }),
  );
}
try {
  await session(false);
  await session(true);
} finally {
  await game.stop();
}
