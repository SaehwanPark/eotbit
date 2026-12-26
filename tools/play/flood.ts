import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { quality } from './display';
import { readScenario } from './scenario';
import { PlaySession } from './session';

const game = new PlaySession();
const cloud = process.argv.includes('--dark') ? 900 : 0;
type Screen = { x: number; y: number; depth: number };
type Marker = { center: Screen; near: Screen[] };

// 눈금 중앙과 고정석 마름모의 네 변을 따로 본다. 화면을 벗어난 점은 분모에 넣지 않는다.
async function pixels(marks: Marker[], anchors: Marker[][]) {
  const src = 'data:image/png;base64,' + (await game.page.screenshot()).toString('base64');
  return game.page.evaluate(
    async ({ src, ticks, roofs }) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
      ctx.drawImage(image, 0, 0);
      const results = [ticks, roofs].map((points, index) => {
        const roof = index === 1;
        let count = 0,
          target = 0,
          clear = 0;
        for (const { center: p, near } of points) {
          const x = Math.round(p.x),
            y = Math.round(p.y);
          if (
            x < 3 ||
            x >= image.width - 3 ||
            y < 3 ||
            y >= image.height - 3 ||
            p.depth < 0 ||
            p.depth > 1
          )
            continue;
          count++;
          const patch = ctx.getImageData(x - 3, y - 3, 7, 7).data;
          let peak = -1;
          for (let i = 0; i < patch.length; i += 4) {
            const r = patch[i]!,
              g = patch[i + 1]!,
              b = patch[i + 2]!;
            if (
              roof
                ? g >= 175 && b >= 190 && b - r > 35 && g - r > 23
                : r > 185 && g >= 115 && r - b > 55 && g - b > 28
            ) {
              peak = Math.max(peak, 0.2126 * r + 0.7152 * g + 0.0722 * b);
            }
          }
          if (peak >= 0) {
            target++;
            // 눈금 앞뒤 지붕과 마름모 안팎의 밝기를 잰다. 화면 밖으로 나가면 대비를 인정하지 않는다.
            const flanks = near.map((p) => {
              const x = Math.round(p.x),
                y = Math.round(p.y);
              if (
                x < 1 ||
                x >= image.width - 1 ||
                y < 1 ||
                y >= image.height - 1 ||
                p.depth < 0 ||
                p.depth > 1
              )
                return 255;
              const values = [];
              const data = ctx.getImageData(x - 1, y - 1, 3, 3).data;
              for (let j = 0; j < data.length; j += 4)
                values.push(0.2126 * data[j]! + 0.7152 * data[j + 1]! + 0.0722 * data[j + 2]!);
              return values.sort((a, b) => a - b)[4]!;
            });
            if (peak - Math.max(...flanks) >= 48) clear++;
          }
        }
        return { target, clear, count };
      });
      return { scale: results[0]!, diamond: results[1]! };
    },
    { src, ticks: marks, roofs: anchors.flat() },
  );
}

try {
  for (const source of ['flood-retry', 'clock-gap', 'palace-2026']) {
    const { seed, mode, scene, steps } = await readScenario(
      source === 'palace-2026' ? source : 'tools/play/scenarios/' + source + '.json',
    );
    await game.start(seed, mode, scene);
    const hash = createHash('sha256');
    const samples: ({ tick: number } & Awaited<ReturnType<typeof pixels>>)[] = [];
    const recovery: number[][] = [];
    let anchor,
      reloads = 0,
      total = 0,
      hit = 0,
      silent = 0,
      tick = 0;
    for (const step of steps) {
      if (step.reload) {
        await game.reload();
        reloads++;
        tick = 0;
      }
      if (step.input) await game.input(step.input);
      const end = tick + step.ticks;
      while (tick < end) {
        const n =
          source === 'palace-2026'
            ? end - tick
            : Math.min(end - tick, tick < 121 && source === 'flood-retry' ? 121 - tick : 1);
        const state = await game.observe(n, false, cloud);
        tick += n;
        total += n;
        assert('field' in state && state.journey && state.field?.clock && state.tick === tick);
        if (step.expect && end === tick) assert.partialDeepStrictEqual(state, step.expect);
        const {
          player,
          field: { clock },
          events,
          journey,
          camera,
        } = state;
        hash.update(JSON.stringify([tick, player, clock, events, journey, camera]));
        if (source === 'palace-2026') {
          if (reloads) assert(journey.shortcutOpen && journey.bosses.monolith);
          continue;
        }
        if (!clock.zone) continue;
        const { flood, view } = await game.page.evaluate(() => window.__EOTBIT_PLAY__!.inspect());
        const { anchors, marks, decks } = flood;
        const bridge = clock.zone === 'bridge';
        const counts = clock.warning ? Math.ceil(clock.remaining / 10) : 0;
        assert.equal(marks.length, counts * (bridge ? 2 : 1), '눈금 ' + tick);
        for (const m of marks) assert.equal(m.x < 0, clock.warning === 'left', '예고 방향 ' + tick);
        assert(clock.indicator?.includes(bridge ? '◇' : '바늘'));
        if (bridge) {
          // 마지막 침수부터 재시도 후까지 렌즈 높이와 검사 머리·발의 화면 위치를 별도로 남긴다.
          if (tick >= 300) recovery.push([tick, view.eye[1]!, view.crown.y, view.feet.y]);
          assert.equal(decks.length, 4);
          assert.equal(anchors.length, 3);
          for (const { left, y } of decks)
            assert.equal(y < -2, clock.down === (left ? 'left' : 'right'), '침수 방향 ' + tick);
          if (tick === 227) anchor = { x: player.x, z: player.z, ground: player.ground };
          if (tick === 338) {
            assert(events.some((e) => e.type === 'RETRY' && e.tick === 338 && e.damage === 31.5));
            assert.deepEqual({ x: player.x, z: player.z, ground: player.ground }, anchor);
            hit = tick;
          }
        } else if (clock.age === 120) {
          assert.equal(clock.bell, false);
          assert.equal(clock.down, 'right');
          silent = tick;
        }
        if (clock.remaining % 10 === 1 || clock.remaining % 10 === 0 || tick === 338) {
          const seen = await pixels(marks, anchors);
          samples.push({ tick, ...seen });
        }
      }
    }
    if (source === 'flood-retry') assert.equal(hit, 338);
    if (source === 'clock-gap') assert.equal(silent, 181);
    if (source === 'palace-2026') assert.equal(reloads, 2);
    const summary = (id: 'scale' | 'diamond', until = Infinity) =>
      samples
        .filter((s) => s.tick <= until)
        .reduce(
          (a, m) => ({
            target: a.target + m[id].target,
            clear: a.clear + m[id].clear,
            count: a.count + m[id].count,
          }),
          { target: 0, clear: 0, count: 0 },
        );
    const before =
      source === 'flood-retry'
        ? { scale: summary('scale', 301), diamond: summary('diamond', 301) }
        : undefined;
    if (process.argv.includes('--limits')) {
      assert.equal(
        cloud,
        quality === 'low' ? 900 : 0,
        '일반은 기본 위상, 저사양은 --dark로 비교하세요.',
      );
      if (before) {
        assert.equal(before.scale.count, 152);
        assert.equal(before.diamond.count, 1505);
        assert(before.scale.clear >= 120, '침수 직전 다리의 눈금 대비');
        assert(before.diamond.clear >= (quality === 'low' ? 1230 : 1197), '마름모 대비');
      }
      if (source === 'clock-gap') {
        const ticks = summary('scale');
        assert.equal(ticks.count, 90);
        assert(ticks.clear >= 65, '종이 울리지 않는 박자의 눈금 대비');
      }
    }
    console.log(
      JSON.stringify({
        source,
        cloud,
        total,
        before,
        reloads,
        anchor,
        hit,
        silent,
        digest: hash.digest('hex'),
        scale: summary('scale'),
        diamond: summary('diamond'),
        ...(process.argv.includes('--frames') ? { samples, recovery } : {}),
      }),
    );
  }
} finally {
  await game.stop();
}
