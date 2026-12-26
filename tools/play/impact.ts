import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readScenario } from './scenario';
import { PlaySession } from './session';

const summary = process.argv.includes('--summary');
const sources = [
  'hold',
  'slash',
  'slash-dark',
  'slash-far',
  'slash-free',
  'slash-miss',
  'homing',
  'saber-slam',
  'saber-ignite',
  'counter-chain',
  'saber-eclipse',
];
const game = new PlaySession({ width: 1280, height: 720 });
const cloud = process.argv.includes('--dark') ? 900 : 0;
try {
  for (const source of sources) {
    const { seed, mode, scene, initialSave, steps } = await readScenario(
      'tools/play/scenarios/' + source + '.json',
    );
    await game.start(seed, mode, scene, JSON.stringify(initialSave));
    const checks = createHash('sha256');
    const track = [];
    for (const step of steps) {
      assert(!step.reload);
      if (step.input) await game.input(step.input);
      const { rows, state } = await game.page.evaluate(
        ({ ticks, cloud }) => {
          const session = window.__EOTBIT_PLAY__!;
          const rows = [];
          for (let i = 0; i < ticks; i++) {
            const { events, player, tick, progression, camera, enemies, homing, boss } =
              session.advance(1, cloud);
            const frame = session.inspect();
            const { sparks, sweep, shots } = frame;
            const n = sparks.length;
            const cx = sparks.reduce((a, b) => a + b.point[0], 0) / (n || 1);
            const cy = sparks.reduce((a, b) => a + b.point[1], 0) / (n || 1);
            const cz = sparks.reduce((a, b) => a + b.point[2], 0) / (n || 1);
            const spread =
              sparks.reduce(
                (a, { point: [x, y, z] }) => a + Math.hypot(x - cx, y - cy, z - cz),
                0,
              ) / (n || 1);
            const span = sparks.reduce((a, b) => a + b.length, 0);
            const red = sparks.filter((s) => s.red).length;
            const blue = sparks.filter((s) => s.blue).length;
            const current = events.filter((e) => e.tick === tick);
            rows.push({
              tick,
              player,
              progression,
              camera,
              events: current,
              enemies,
              boss,
              homing,
              streaks: frame.homing,
              sweep,
              spread,
              span,
              n,
              red,
              blue,
              shots: shots.map((s) => ({ black: s.black, center: s.center })),
            });
          }
          return { rows, state: session.observe() };
        },
        { ticks: step.ticks, cloud },
      );
      if (step.expect) assert.partialDeepStrictEqual(state, step.expect);
      for (const r of rows) {
        const {
          tick,
          player,
          camera,
          progression,
          events,
          enemies,
          boss,
          homing,
          streaks,
          sweep,
          n,
          span,
          spread,
          red,
          blue,
          shots,
        } = r;
        assert(Number.isFinite(spread + span));
        assert.equal(homing, streaks, source + ' 유도탄 ' + tick);
        if (source === 'saber-slam' && tick < 90)
          assert.equal(n, 0, '빗나간 공격의 적중광 ' + tick);
        // 고정 F는 멀어도 맞는다. 자유 시점의 같은 궤적은 빗나갈 때도 검기만 지나간다.
        if (source.startsWith('slash')) {
          const first =
            source === 'slash-dark'
              ? 422
              : source === 'slash-far' || source === 'slash-free'
                ? 457
                : 421;
          assert.equal(sweep, tick >= first && tick < first + 16, source + ' 검기 ' + tick);
          if ((source === 'slash-free' && tick >= 448) || (source === 'slash-miss' && tick >= 425))
            assert.equal(n, 0, source + ' 적중광 ' + tick);
          if (tick === first && source !== 'slash-miss' && source !== 'slash-free')
            assert(events.some((e) => e.type === 'SLASH_HIT') && n > 0);
        }
        if (events.some((e) => e.type === 'RESTART')) assert(!n && !sweep && !streaks);
        checks.update(
          JSON.stringify([tick, player, camera, progression, events, enemies, boss, homing, shots]),
        );
        track.push({ tick, n, span, spread, red, blue, sweep, streaks, events, shots });
      }
    }
    const active = track.filter((row) => row.n > 0);
    const ranges: number[][] = [];
    for (const { tick } of active) {
      const prev = ranges.at(-1);
      if (prev && prev[1] === tick - 1) prev[1] = tick;
      else ranges.push([tick, tick]);
    }
    console.log(
      JSON.stringify({
        source,
        digest: checks.digest('hex'),
        ticks: track.length,
        ranges,
        peak: Math.max(0, ...active.map((x) => x.n)),
        ...(!summary ? { track } : {}),
      }),
    );
  }
} finally {
  await game.stop();
}
