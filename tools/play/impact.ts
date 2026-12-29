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
      assert((dark ? red : blue) > 0, source + ' 발동색 ' + tick);
      assert.equal(dark ? blue : red, 0, source + ' 반대 색 혼입 ' + tick);
    }
  }
  if (source === 'hold') {
    tint(123, 148, false);
    assert(at(123).spread > at(127).spread && at(127).spread > 0);
    assert(at(201).spread < at(204).spread, '관통은 흡수와 반대');
  }
  if (source === 'slash') {
    // 극성 없는 흰색 파편이 주색을 덮으면 흑백 성공 신호가 서로 비슷해진다.
    for (const start of [123, 201]) {
      const first = at(start);
      assert(first.spread > at(start + 4).spread && at(start + 4).spread > 0, '완벽 막기 수렴');
      assert((start === 123 ? first.blue : first.red) > first.n / 2, '완벽 막기의 주색');
      gap(start + 10, start + 11);
    }
    tint(123, 136, false);
    tint(201, 214, true);
    assert(at(411).spread < at(414).spread, '쳐내기는 밖으로');
    gap(420, 420);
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
  if (source === 'counter-chain') {
    tint(22, 36, true);
    tint(87, 120, false);
  }
  if (source === 'saber-eclipse') tint(1444, 1462, true);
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
  const capture = async (x: number, hit: number) => {
    await game.start(22, 'training');
    await game.input([{ kind: 'button', button: 'right', down: true }]);
    const guard = await game.observe(hit);
    const type = hit === 123 ? 'ABSORB' : 'PIERCE';
    assert('events' in guard && guard.events.some((e) => e.type === type && e.tick === hit));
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
  const front = await capture(640, 123);
  for (const x of [1100, 254]) {
    const turned = await capture(x, 123);
    assert(Math.abs(turned.angle - front.angle) > 1);
    assert.deepEqual(turned.points, front.points, '시점 전환 후 흡수 위치');
  }
  // 관통은 기존대로 몸의 회전을 따라간다.
  const pierced = await capture(640, 201);
  assert.notDeepEqual((await capture(1100, 201)).points, pierced.points);
}

// 훈련장에서 막는 빔은 흰색이다. 본편에서는 흑색 빔의 중성 불꽃도 원래대로 남아야 한다.
async function checkFieldBeams(game: PlaySession, cloud: number) {
  const { seed, mode, scene, initialSave, steps } = await readScenario('episode-1-2026');
  await game.start(seed, mode, scene, JSON.stringify(initialSave));
  const targets = [2926, 2935, 2961, 6443, 6448, 6459];
  let tick = 0;
  for (const step of steps) {
    if (!targets.length) break;
    assert(!step.reload);
    if (step.input) await game.input(step.input);
    const end = tick + step.ticks;
    while (tick < end && targets.length) {
      const next = Math.min(end, targets[0]!);
      const state = await game.observe(next - tick, next !== targets[0], cloud);
      tick = next;
      if (tick !== targets[0]) continue;
      targets.shift();
      const black = tick >= 6443;
      assert(
        'hazards' in state &&
          state.hazards.beams.some((b) => b.blocked && b.color === (black ? 'black' : 'white')),
      );
      const sparks = await game.page.evaluate(() => window.__EOTBIT_PLAY__!.inspect().sparks);
      assert.deepEqual(
        [sparks.length, sparks.filter((s) => s.red).length, sparks.filter((s) => s.blue).length],
        black ? [19, 14, 0] : [19, 0, 17],
        '지속 빔의 속성색과 중성 불꽃 ' + tick,
      );
    }
  }
  assert.equal(targets.length, 0);
}

const game = new PlaySession({ width: 1280, height: 720 });
const cloud = process.argv.includes('--dark') ? 900 : 0;
try {
  let normalBeam: ContactSample[] = [];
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
              cut: frame.lockedCut,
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
        // 고정 F의 칼금은 첫 파편에 닿는다. 자유 시점은 빗나갈 때도 부채꼴이 남는다.
        if (source.startsWith('slash')) {
          const first =
            source === 'slash-dark'
              ? 422
              : source === 'slash-far' || source === 'slash-free'
                ? 457
                : 421;
          const free = source === 'slash-free' || source === 'slash-miss';
          assert.equal(sweep, free && tick >= first && tick < first + 16, source + ' 검기 ' + tick);
          assert.equal(
            !!r.cut,
            !free && tick >= first && tick < first + 3,
            source + ' 칼금 ' + tick,
          );
          if ((source === 'slash-free' && tick >= 448) || (source === 'slash-miss' && tick >= 425))
            assert.equal(n, 0, source + ' 적중광 ' + tick);
          if (tick === first && !free) {
            const hit = events.find((e) => e.type === 'SLASH_HIT');
            const shards = events.find((e) => e.type === 'DEFEATED');
            assert(hit && shards && hit.target === shards.target && n > 0 && r.cut);
            const { start, end, gap } = r.cut;
            assert(Math.hypot(end[0] - shards.x, end[1] - shards.y, end[2] - shards.z) < 0.001);
            if (source === 'slash-far') {
              assert(gap > 1);
              assert(Math.hypot(start[0] - hit.x, start[1] - hit.y, start[2] - hit.z) < 0.001);
            } else {
              assert(gap < 0.001, source + ' 칼날과 절단선 사이의 틈');
              assert(r.cut.centerGap < 0.3, source + ' 첫 파편을 벗어난 칼날');
            }
          }
        }
        if (events.some((e) => e.type === 'RESTART')) assert(!n && !sweep && !streaks && !r.cut);
        checks.update(
          JSON.stringify([tick, player, camera, progression, events, enemies, boss, homing, shots]),
        );
        track.push({ tick, n, span, spread, red, blue, sweep, streaks, events, shots });
      }
    }
    if (limits) {
      checkSignals(source, track);
      assert(
        track.every((row) => row.n <= 114),
        source + ' 동시 파편',
      );
      // 완벽 막기의 첫 빛만 306~315틱에 더해지고, 남은 빔은 일반 막기와 같다.
      if (source === 'hold') normalBeam = track.slice(305, 395);
      if (source === 'slash') {
        assert(track[305]!.n > normalBeam[0]!.n);
        const profile = ({ n, span, spread, red, blue }: ContactSample) => [
          n,
          span,
          spread,
          red,
          blue,
        ];
        assert.deepEqual(track.slice(315, 395).map(profile), normalBeam.slice(10).map(profile));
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
  if (limits) {
    await checkTurn(game);
    await checkFieldBeams(game, cloud);
  }
} finally {
  await game.stop();
}
