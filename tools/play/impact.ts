import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readScenario } from './scenario';
import { PlaySession } from './session';

const limits = process.argv.includes('--limits');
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

interface ContactSample {
  tick: number;
  n: number;
  red: number;
  blue: number;
  span: number;
  spread: number;
  events: readonly { type: string }[];
}

function checkSignals(source: string, track: readonly ContactSample[]) {
  const at = (tick: number) => {
    const row = track[tick - 1];
    assert(row, source + ' 관찰 누락 ' + tick);
    assert.equal(row.tick, tick);
    return row;
  };
  const gap = (first: number, last: number) => {
    for (let tick = first; tick <= last; tick++)
      assert.equal(at(tick).n, 0, source + ' 남은 적중광 ' + tick);
  };
  // 같은 피격·발사에서 나온 빛은 도중에 검을 바꿔도 맞힌 속성을 따라간다.
  function tint(from: number, to: number, dark: boolean) {
    assert(at(from).n > 0, source + ' 적중 시작 ' + from);
    for (let tick = from; tick <= to; tick++) {
      const { n, red, blue } = at(tick);
      if (!n) continue;
      assert(dark ? red > blue : blue > red, source + ' 발동색 ' + tick);
    }
  }
  if (source === 'hold') {
    assert(at(123).spread > at(127).spread && at(127).spread > 0);
    assert(at(201).spread < at(204).spread, '관통은 흡수와 반대');
  }
  if (source === 'slash') {
    tint(123, 136, false);
    tint(201, 214, true);
    assert(at(411).spread < at(414).spread, '쳐내기는 밖으로');
    assert(at(420).n === 0 || at(420).span < at(411).span);
    tint(421, 434, false);
    gap(435, 442);
  }
  if (source === 'slash-dark') {
    tint(422, 435, true);
    gap(436, 443);
  }
  if (source === 'slash-far') {
    tint(457, 470, false);
    gap(471, 479);
  }
  if (source === 'homing') {
    const hits = track.filter((r) => r.events.some((e) => e.type === 'HOMING_HIT'));
    assert.equal(hits.length, 7);
    for (const { tick } of hits) tint(tick, tick, false);
    tint(433, 467, false);
    gap(468, 474);
  }
  if (source === 'counter-chain') tint(22, 36, true);
  if (source === 'saber-ignite') gap(47, 48);
  if (source === 'saber-slam') {
    tint(165, 172, false);
    tint(350, 355, true);
    gap(173, 191);
    gap(356, 360);
  }
}

// 123틱에 이미 받은 탄이다. 다음 틱의 조준 방향과 다시 그린 횟수가 궤적을 바꾸면 안 된다.
async function checkTurn(game: PlaySession) {
  const capture = async (x: number) => {
    await game.start(22);
    await game.input([{ kind: 'button', button: 'right', down: true }]);
    const guard = await game.observe(123);
    assert('events' in guard && guard.events.some((e) => e.type === 'ABSORB'));
    await game.input([{ kind: 'pointer', x, y: 360 }]);
    const rows = await game.page.evaluate(() => {
      const play = window.__EOTBIT_PLAY__!;
      return Array.from({ length: 8 }, () => {
        const state = play.advance(1);
        const sparks = play.inspect().sparks;
        window.dispatchEvent(new Event('resize'));
        return { facing: state.player.facing, sparks, again: play.inspect().sparks };
      });
    });
    assert(rows[0]!.sparks.length > 0);
    for (const { sparks, again } of rows) assert.deepEqual(again, sparks);
    return { angle: rows[0]!.facing, points: rows.map((r) => r.sparks) };
  };
  const front = await capture(640);
  for (const x of [1100, 254]) {
    const turned = await capture(x);
    assert(Math.abs(turned.angle - front.angle) > 1);
    assert.deepEqual(turned.points, front.points, '시점 전환 후 흡수 위치');
  }
}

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
    if (limits) checkSignals(source, track);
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
  if (limits) await checkTurn(game);
} finally {
  await game.stop();
}
