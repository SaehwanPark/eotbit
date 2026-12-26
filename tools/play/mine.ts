import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { sight } from '../../src/domain/world/gorge';
import { viewport } from './display';
import { readScenario } from './scenario';
import { PlaySession } from './session';

const cloud = process.argv.includes('--dark') ? 900 : 0;
const limits = process.argv.includes('--limits');
const fade = process.argv.includes('--fade');
const transitions = [925, 1938, 7345, 9907, 10439, 11334];
const report = process.argv.includes('--frames');
const game = new PlaySession(viewport);
const passage = [
  [919, 945],
  [1681, 1733],
  [1816, 1864],
  [1935, 1941],
  [7329, 7384],
  [9863, 9929],
  [10265, 10442],
  [11165, 11336],
] as const;
// 전조·발동·소멸은 전 틱을 읽는다. 픽셀 비교에는 전환 전후와 겹침이 심한 틱을 쓴다.
const captures = new Set([
  924, 925, 926, 943, 1683, 1719, 1727, 1817, 1818, 1854, 1937, 1938, 7336, 7344, 7345, 7362, 7363,
  7364, 7365, 7366, 7367, 7368, 9864, 9906, 9907, 10267, 10282, 10318, 10319, 10341, 10342, 10348,
  10438, 10439, 11167, 11208, 11241, 11242, 11248, 947, 958, 959, 977, 995, 1000, 1020, 1034, 1035,
  1041, 1042, 1047, 1054, 1100, 1122, 1123, 1129, 1130, 1160, 1210, 1211, 1217, 12323, 12372, 12397,
  12398, 12400, 12401, 12402, 12404, 12405, 12414, 12473, 12475, 12476, 12482, 12483,
]);

async function observe() {
  return game.page.evaluate(() => {
    const { signals, mine } = window.__EOTBIT_PLAY__!.inspect();
    if (!mine) throw Error('3장 갱도 장면 필요');
    const rims = signals
      .filter((s) => s.name === 'ChargeSignal')
      .map((s) =>
        s.rim
          .map((p) => p.center)
          .filter(
            (p) =>
              p.depth >= -1 &&
              p.depth <= 1 &&
              p.x >= 0 &&
              p.x < innerWidth &&
              p.y >= 0 &&
              p.y < innerHeight,
          ),
      );
    const directions = Array.from(document.querySelectorAll<HTMLElement>('.threats i'), (m, i) =>
      m.hidden ? null : [i, m.className],
    ).filter((m) => m !== null);
    const pointers = Array.from(
      document.querySelectorAll<HTMLElement>('.threats i.charge:not([hidden])'),
      (m) => {
        const { left, top, width, height } = m.getBoundingClientRect();
        return { left, top, width, height };
      },
    );
    return { mine, rims, directions, pointers };
  });
}

async function measure({ mine, rims, pointers }: Awaited<ReturnType<typeof observe>>) {
  const src = 'data:image/png;base64,' + (await game.page.screenshot()).toString('base64');
  return game.page.evaluate(
    async ({ src, lanes, rims, pointers }) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const canvas = document.createElement('canvas');
      const w = (canvas.width = image.width),
        h = (canvas.height = image.height);
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(image, 0, 0);
      const data = ctx.getImageData(0, 0, w, h).data;
      type Point = { x: number; y: number; depth: number };
      const pixel = {
        read(x: number, y: number) {
          const i =
            4 *
            (Math.max(0, Math.min(w - 1, Math.floor(x))) +
              w * Math.max(0, Math.min(h - 1, Math.floor(y))));
          const r = data[i]!,
            g = data[i + 1]!,
            b = data[i + 2]!;
          return {
            flash: r >= 222 && g >= 210 && r - b >= 14 && g - b >= 8,
            gold: r >= 188 && g >= 110 && r - b >= 58 && g - b >= 24 && r >= g - 6,
            y: Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b),
          };
        },
        inside(p: Point) {
          return (
            p.x >= 2 && p.x < w - 2 && p.y >= 2 && p.y < h - 2 && p.depth >= -1 && p.depth <= 1
          );
        },
        near(p: Point) {
          const values = [];
          for (let dx = -1; dx <= 1; dx++)
            for (let dy = -1; dy <= 1; dy++) values.push(this.read(p.x + dx, p.y + dy));
          return values;
        },
      };
      const edges = lanes.map(({ index, edges }) => {
        const gaps = edges
          .filter(({ edge, outside }) => pixel.inside(edge) && pixel.inside(outside))
          .map(
            ({ edge, outside }) =>
              Math.max(...pixel.near(edge).map((p) => p.y)) - pixel.read(outside.x, outside.y).y,
          )
          .sort((a, b) => a - b);
        return {
          index,
          n: gaps.length,
          clear: gaps.filter((g) => g >= 44).length,
          median: gaps[gaps.length >> 1] ?? 0,
        };
      });
      const rings = rims.map(
        (rim) =>
          [
            rim.filter((p) => pixel.near(p).some((c) => c.gold || c.flash)).length,
            rim.length,
          ] as const,
      );
      const gold = pointers.map(({ left, top, width, height }) => {
        let n = 0;
        for (let y = top; y < top + height; y++)
          for (let x = left; x < left + width; x++) if (pixel.read(x, y).gold) n++;
        return n;
      });
      let luma = 0,
        n = 0;
      for (let y = 0.33 * h; y < 0.75 * h; y += 4)
        for (let x = 0.08 * w; x < 0.92 * w; x += 4) {
          luma += pixel.read(x, y).y;
          n++;
        }
      return { edges, rings, gold, luma: +(luma / n).toFixed(1) };
    },
    { src, lanes: mine.lanes, rims, pointers },
  );
}

async function check(source: 'duel-6-story' | 'mine-cross' | 'chapter-3-2026') {
  const hard = source === 'duel-6-story';
  const cross = source === 'mine-cross';
  const { seed, mode, scene, initialSave, steps } = await readScenario(source);
  const spans = cross ? [[12322, 12483] as const] : hard ? [[924, 1220] as const] : passage;
  const nearLight = new Set(
    fade && !hard && !cross
      ? transitions.flatMap((t) => Array.from({ length: 57 }, (_, i) => t - 28 + i))
      : [],
  );
  const samples = [
    ...new Set([
      ...spans.flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i)),
      ...nearLight,
    ]),
  ].sort((a, b) => a - b);
  const digest = createHash('sha256');
  const marks: number[][] = [];
  const strikes: number[][] = [];
  const pairs: number[] = [];
  const lines = { soon: [0, 0], later: [0, 0], hit: [0, 0] };
  const ambient: Record<number, number> = {};
  const luma: Record<number, number> = {};
  let at = 0,
    tick = 0,
    lanes = 0,
    ring = 0,
    gold = 0,
    total = 0;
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
      const obs = await observe();
      const { mine, rims, directions } = obs;
      const side = directions.filter(([, kind]) => kind === 'charge');
      for (const [i] of side) marks.push([tick, Number(i)]);
      if (rims.some((r) => r.length)) ring++;
      const radius = sight(state.player.polarity, tick, mine.absorb, mine.release);
      assert(Math.abs(mine.torch - Math.hypot(radius, 1.7)) < 1e-5, '빛 도달 거리 ' + tick);
      const active = mine.cracks
        .map((c, index) => ({ ...c, index }))
        .filter((c) => tick >= c.at - (c.order ? 164 : 75) && tick <= c.at + 6);
      assert.equal(mine.lanes.length, active.length, '균열 수 ' + tick);
      for (const c of active) {
        const lane = mine.lanes.find((l) => l.index === c.index);
        assert(
          lane &&
            Math.abs(lane.x - c.x) < 1e-6 &&
            Math.abs(lane.z - c.z) < 1e-6 &&
            Math.abs(lane.angle - c.angle) < 1e-6,
        );
        assert.equal(lane.width, 1.72);
        assert.equal(lane.length, 48);
        assert.equal(lane.marks, c.order ?? 0);
        if (c.at === tick) {
          strikes.push([tick, c.index]);
          if (cross)
            assert(
              state.events.some(
                (e) =>
                  e.tick === tick && e.type === 'HIT' && e.source === 'slam' && e.damage === 26,
              ),
            );
        }
        lanes++;
      }
      digest.update(
        JSON.stringify([
          tick,
          mine.cracks,
          mine.release,
          mine.absorb,
          rims.map((r) => r.length),
          directions,
        ]),
      );
      if (!captures.has(tick) && !nearLight.has(tick)) continue;
      const pixels = await measure(obs);
      if (report) console.log(tick, JSON.stringify(pixels));
      luma[tick] = pixels.luma;
      ambient[tick] = mine.ambient;
      if (!captures.has(tick)) continue;
      assert.equal(pixels.gold.length, side.length);
      assert(
        pixels.gold.every((v) => v >= 24),
        '화면 밖 방향 ' + tick,
      );
      for (const [lit, n] of pixels.rings) {
        gold += lit;
        total += n;
        assert(lit > 0, '돌격 링 ' + tick);
      }
      const soon: number[] = [],
        later: number[] = [];
      for (const edge of pixels.edges) {
        const left = mine.cracks[edge.index]!.at - tick;
        const group = left > 88 ? 'later' : left > 0 ? 'soon' : 'hit';
        const counts = lines[group];
        counts[0] = counts[0]! + edge.clear;
        counts[1] = counts[1]! + edge.n;
        if (edge.n && group !== 'hit') (group === 'soon' ? soon : later).push(edge.median);
      }
      if (soon.length && later.length) pairs.push(Math.min(...soon) - Math.max(...later));
    }
  }
  if (nearLight.size) {
    // 카메라 이동 등도 화면에 반영되므로 조명 자체의 감소와 화면 전체의 변화를 나눠 본다.
    for (const pivot of transitions) {
      let drop = 0,
        at = pivot,
        light = 0;
      for (let i = pivot - 27; i <= pivot + 28; i++) {
        light = Math.max(light, ambient[i - 1]! - ambient[i]!);
        const change = luma[i - 1]! - luma[i]!;
        if (change > drop) {
          drop = change;
          at = i;
        }
      }
      if (limits) assert(drop <= 10 && light <= 0.03, '주변광 전환 ' + pivot);
      console.log('drop', pivot, +drop.toFixed(1), at, +light.toFixed(4));
    }
  }
  console.log(
    JSON.stringify({
      source,
      at,
      lanes,
      strikes,
      ring,
      marks,
      gold,
      total,
      lines,
      pairs,
      luma,
      hash: digest.digest('hex'),
    }),
  );
  assert.equal(at, samples.length);
  assert.equal(lanes, hard ? 608 : 164);
  if (limits) {
    if (hard) {
      assert.equal(pairs.length, 10);
      assert(pairs.filter((d) => d >= 24).length >= 8, '동시 예고 우선순위');
      assert(lines.later[0]! >= 0.8 * lines.later[1]! && lines.later[1]! > 0, '후순위 경계');
    } else {
      assert(total > 0 && gold >= 0.7 * total, '돌격 둘레');
      assert(lines.soon[1]! > 0 && lines.soon[0]! >= 0.65 * lines.soon[1]!, '균열 경계');
    }
  }
  if (cross) {
    assert.equal(ring, 74);
    assert.deepEqual(strikes, [
      [12398, 0],
      [12476, 1],
    ]);
    return;
  }
  assert.equal(ring, hard ? 0 : fade ? 192 : 188);
  assert.deepEqual(
    strikes,
    hard
      ? [
          [1035, 0],
          [1123, 1],
          [1123, 2],
          [1211, 3],
        ]
      : [
          [10342, 0],
          [11242, 0],
        ],
  );
  assert.deepEqual(marks, hard ? [] : Array.from({ length: 5 }, (_, i) => [7363 + i, 10]));
}
// 같은 갱도 입구에서 멈추고 후진한다. 입력과 무관하게 같은 곳에서는 같은 빛이 남아야 한다.
async function turn() {
  const { seed, mode, scene, initialSave, steps } = await readScenario('chapter-3-2026');
  await game.start(seed, mode, scene, JSON.stringify(initialSave));
  let tick = 0;
  for (const step of steps) {
    if (step.input) await game.input(step.input);
    const n = Math.min(939 - tick, step.ticks);
    await game.observe(n, true, cloud);
    tick += n;
    if (tick === 939) break;
  }
  const initial = await game.observe(0);
  assert('player' in initial && initial.tick === 939);
  const start = await game.page.evaluate(() => window.__EOTBIT_PLAY__!.inspect().mine);
  assert(start);
  const seen = new Map<number, number>([[Math.round(initial.player.z * 1e5), start.ambient]]);
  const digest = createHash('sha256');
  let step = 0,
    returned = 0,
    prev = start.ambient,
    repeat = 0;
  for (const [key, down, length] of [
    ['KeyW', false, 12],
    ['KeyS', true, 34],
    ['KeyS', false, 8],
    ['KeyW', true, 134],
    ['KeyW', false, 8],
  ] as const) {
    await game.input([{ kind: 'key', code: key, down }]);
    for (let i = 0; i < length; i++) {
      const state = await game.observe(1, false, cloud);
      tick++;
      assert('events' in state && state.tick === tick);
      const m = await game.page.evaluate(() => window.__EOTBIT_PLAY__!.inspect().mine);
      assert(m);
      digest.update(JSON.stringify([state.player, state.events, state.camera, m.torch]));
      const p = Math.round(state.player.z * 1e5);
      const past = seen.get(p);
      if (past !== undefined) {
        repeat++;
        returned = Math.max(returned, Math.abs(m.ambient - past));
      }
      seen.set(p, m.ambient);
      step = Math.max(step, Math.abs(m.ambient - prev));
      prev = m.ambient;
    }
  }
  console.log(JSON.stringify({ tick, repeat, step, returned, hash: digest.digest('hex') }));
  assert.equal(tick, 1135);
  if (limits) assert(step <= 0.01, '입구 한 틱 주변광 변화');
  assert(repeat > 20 && returned < 1e-6, '입구 정지·왕복 때 위치별 조명 차이');
}

try {
  if (process.argv.includes('--turn')) await turn();
  else if (process.argv.includes('--cross')) await check('mine-cross');
  else {
    await check('chapter-3-2026');
    await check('duel-6-story');
    await check('mine-cross');
  }
} finally {
  await game.stop();
}
