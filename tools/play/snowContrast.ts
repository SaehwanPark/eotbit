import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { quality } from './display';
import { readScenario } from './scenario';
import { projectedShots, shotContrast } from './shotContrast';
import { PlaySession } from './session';

const shade = process.argv.includes('--shade');
const { seed, mode, scene, initialSave, steps } = await readScenario(
  shade ? 'snow-shade' : 'chapter-4-2026',
);
const game = new PlaySession();
const digest = createHash('sha256');
const cloud = process.argv.includes('--dark') ? 900 : 0;
// 챕터 4, 백탄 일제사격 12번. 탄이 나온 틱부터 5틱 간격으로 12번씩 추적한다.
const volleys = [
  12045, 12245, 12985, 13075, 13345, 13435, 13570, 14407, 14587, 16061, 17609, 17672,
];
const ticks = shade
  ? Array.from({ length: 56 }, (_, i) => 12045 + i)
  : volleys.flatMap((t) => Array.from({ length: 12 }, (_, i) => t + i * 5));
let index = 0,
  tick = 0;
const observations = [];

try {
  await game.start(seed, mode, scene, JSON.stringify(initialSave));
  for (const step of steps) {
    if (index >= ticks.length) break;
    assert(!step.reload);
    if (step.input) await game.input(step.input);
    const end = tick + step.ticks;
    while (tick < end && index < ticks.length) {
      const target = Math.min(end, ticks[index]!);
      const state = await game.observe(target - tick, false, cloud);
      tick = target;
      assert('events' in state && state.tick === tick);
      digest.update(JSON.stringify([state.player, state.events]));
      if (tick !== ticks[index]) continue;
      index++;
      if (volleys.includes(tick))
        assert(
          state.events.some(
            (e) => e.tick === tick && e.type === 'VOLLEY' && e.polarity === 'white',
          ),
          '백탄 발사 ' + tick,
        );
      if (shade && tick > 12045) {
        assert.equal(state.player.locked, null);
        assert(Math.abs(state.camera.pitch + 0.058) < 1e-6);
      }
      const points = (await projectedShots(game.page)).filter((p) => !p.black);
      if (shade) {
        assert.equal(points.length, 1);
        assert.equal(points[0]!.index, 0);
      }
      digest.update(JSON.stringify(points.map(({ index, x, y, r }) => ({ index, x, y, r }))));
      const row = await shotContrast(game.page, points);
      for (const { index, x, y, r, background, core, bright, rim, outline } of row)
        observations.push({ tick, index, x, y, r, background, white: core, bright, rim, outline });
    }
  }
  assert.equal(index, ticks.length);
  let passed = 0;
  for (const light of [false, true]) {
    const sample = observations.filter((o) => (light ? o.background >= 145 : o.background < 145));
    const readable = sample.filter((o) => o.white >= 16 && o.outline >= 12);
    passed += readable.length;
    if (shade) assert(sample.length > 0, '밝은 면과 그늘 모두 확인');
    console.log(
      JSON.stringify({ light, quality, cloud, count: sample.length, readable: readable.length }),
    );
  }
  console.log(
    JSON.stringify({ from: ticks[0], to: tick, samples: index, hash: digest.digest('hex') }),
  );
  if (process.argv.includes('--frames'))
    for (const sample of observations) console.log(JSON.stringify(sample));
  assert.equal(observations.length, shade ? 56 : 209);
  if (process.argv.includes('--limits'))
    assert(passed >= (shade ? 56 : quality === 'high' && cloud === 0 ? 198 : 196), '백탄 대비');
} finally {
  await game.stop();
}
