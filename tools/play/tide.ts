import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { viewport } from './display';
import { readScenario } from './scenario';
import { PlaySession } from './session';

type Point = { x: number; y: number; depth: number };
const game = new PlaySession(viewport);
const cloud = process.argv.includes('--dark') ? 900 : 0;
const report = process.argv.includes('--report');
const mirror = process.argv.includes('--mirror');
const inside = (p: Point) =>
  p.depth >= -1 &&
  p.depth < 1 &&
  p.x >= 0 &&
  p.x < viewport.width &&
  p.y >= 0 &&
  p.y < viewport.height;

// 화살표 안쪽 15개 점에서 1픽셀 이내에 남은 금색 면을 센다. 주변 바닥의 넓은 반사를 합산하지 않는다.
async function coverage(markers: Point[][]) {
  if (!markers.length) return [];
  const src = 'data:image/png;base64,' + (await game.page.screenshot()).toString('base64');
  return game.page.evaluate(
    async ({ src, markers }) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
      ctx.drawImage(image, 0, 0);
      const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
      return markers.map(
        (points) =>
          points.filter(({ x, y }) => {
            for (let dy = -1; dy <= 1; dy++)
              for (let dx = -1; dx <= 1; dx++) {
                const i = Math.floor(x) + dx,
                  j = Math.floor(y) + dy;
                if (i < 0 || j < 0 || i >= canvas.width || j >= canvas.height) continue;
                const offset = (j * canvas.width + i) * 4;
                const r = data[offset]!,
                  g = data[offset + 1]!,
                  b = data[offset + 2]!;
                if (r >= 205 && g >= 136 && r - b >= 26 && g - b >= 14 && r >= g - 4) return true;
              }
            return false;
          }).length,
      );
    },
    { src, markers },
  );
}

function triangle(t: Point, l: Point, r: Point) {
  const samples: Point[] = [];
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 5 - i; j++) {
      const a = (i + 0.35) / 5,
        b = (j + 0.35) / 5,
        c = 1 - a - b;
      samples.push({
        x: a * l.x + b * r.x + c * t.x,
        y: a * l.y + b * r.y + c * t.y,
        depth: a * l.depth + b * r.depth + c * t.depth,
      });
    }
  const area = Math.abs((t.x - l.x) * (r.y - l.y) - (t.y - l.y) * (r.x - l.x)) / 2;
  const span = Math.hypot(t.x - (l.x + r.x) / 2, t.y - (l.y + r.y) / 2);
  return { samples, area, span };
}

try {
  for (const source of mirror ? ['tide-left'] : ['tide-turn', 'tide-hit', 'duel-4-story']) {
    const { mode, scene, initialSave, seed, steps } = await readScenario(source);
    await game.start(seed, mode, scene, JSON.stringify(initialSave));
    const digest = createHash('sha256');
    const shotsAt = [];
    const checks = [];
    let tick = 0,
      stops = 0,
      started = 0,
      returned = 0,
      n = 0;
    let prior: { x: number; y: number; z: number; black: boolean; vx: number; vz: number }[] = [];
    const last = source === 'duel-4-story' ? 711 : 758;
    for (const step of steps) {
      if (tick >= last) break;
      assert(!step.reload);
      if (step.input) await game.input(step.input);
      const end = Math.min(last, tick + step.ticks);
      if (tick < 664) {
        const count = Math.min(664, end) - tick;
        await game.observe(count, true, cloud);
        tick += count;
      }
      while (tick < end) {
        tick++;
        const state = await game.observe(1, false, cloud);
        assert('events' in state && state.tick === tick);
        const frame = await game.page.evaluate(() => window.__EOTBIT_PLAY__!.inspect());
        assert(frame.tick === tick);
        const live = state.events.filter((e) => e.tick === tick);
        for (const e of live)
          if (e.type === 'DODGE' || e.type === 'EVADE' || e.type === 'HIT')
            checks.push([tick, e.type]);
        const shots = frame.shots.filter((s) => s.tide !== 0);
        digest.update(JSON.stringify([state.player, live, shots]));
        const waiting = shots.filter((s) => s.pause > 0);
        assert.equal(frame.returns.length, waiting.length, source + ' 표시 개수 ' + tick);
        if (tick === 667) {
          assert.equal(waiting.length, 6);
          assert(waiting.every((s) => s.pause === 42));
          started = tick;
        }
        if (tick >= 667 && tick <= 708) {
          stops++;
          assert.equal(waiting.length, 6);
          assert(waiting.every((s) => s.pause === 709 - tick));
        }
        if (tick === 708)
          prior = waiting.map((s) => ({
            x: s.x,
            y: s.y,
            z: s.z,
            vx: s.velocity.x,
            vz: s.velocity.z,
            black: s.black,
          }));
        if (tick === 709) {
          assert.equal(waiting.length, 0);
          assert.equal(prior.length, 6);
          for (const p of prior) {
            const after = shots.find(
              (s) =>
                s.tide === 2 &&
                Math.hypot(s.previous.x - p.x, s.previous.y - p.y, s.previous.z - p.z) < 1e-4,
            );
            assert(after && p.black === after.black);
            assert(Math.hypot(after.velocity.x + p.vx, after.velocity.z + p.vz) < 1e-4);
          }
          returned = tick;
        }
        const markers = [];
        for (const [i, s] of waiting.entries()) {
          const { tip, left, right } = frame.returns[i]!;
          const dx = tip.x - (left.x + right.x) / 2,
            dz = tip.z - (left.z + right.z) / 2;
          const { x: vx, z: vz } = s.velocity;
          const cosine = -(dx * vx + dz * vz) / (Math.hypot(dx, dz) * Math.hypot(vx, vz));
          assert(cosine > 0.999, source + ' 귀환 방향 ' + tick);
          if (!inside(s.center) || tick > 708) continue;
          const { samples, area, span } = triangle(tip.center, left.center, right.center);
          markers.push({ black: s.black, area, span, samples });
        }
        if (markers.length) {
          const counts = await coverage(markers.map((m) => m.samples));
          for (const [i, m] of markers.entries()) {
            const gold = counts[i]!;
            if (gold >= 10) n++;
            shotsAt.push({ tick, black: m.black, gold, area: m.area, span: m.span });
          }
        }
      }
      if (step.expect && tick < last)
        assert.partialDeepStrictEqual(await game.observe(), step.expect);
    }
    assert.equal(stops, 42);
    if (source === 'tide-turn' || source === 'tide-left')
      assert.deepEqual(checks, [
        [686, 'HIT'],
        [743, 'DODGE'],
        [746, 'EVADE'],
      ]);
    if (source === 'tide-hit')
      assert.deepEqual(checks, [
        [686, 'HIT'],
        [752, 'HIT'],
      ]);
    console.log(
      JSON.stringify({
        source,
        digest: digest.digest('hex'),
        started,
        returned,
        stops,
        checks,
        viewport,
        readable: n,
        shotsAt,
      }),
    );
    if (!report && source !== 'duel-4-story') {
      // 카메라에서 첫 탄열이 사라져 분모가 작아지는 회귀도 함께 잡는다.
      assert.equal(shotsAt.length, mirror ? 67 : 74);
      assert(n >= shotsAt.length * 0.9, source + ' 금색 화살촉');
      const rim = shotsAt.filter((shot) => shot.tick === 708);
      assert.equal(rim.length, 3);
      assert(rim.every((shot) => shot.gold >= 10 && shot.area >= 100 && shot.span >= 16));
    }
  }
} finally {
  await game.stop();
}
