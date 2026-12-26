import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { z } from 'zod';
import { viewport, qualityQuery, displaySample } from './display';
import { chaptersInRecord } from './episode-record';
import { startPlayback } from './profileInput';

const source = process.argv[2]!;
const seconds = z.coerce
  .number()
  .min(5)
  .max(600)
  .parse(process.argv[3] ?? 15);
const visits = await chaptersInRecord(source);
const select = process.argv[4];
const duel = process.argv[5] === 'boss';
const server = await createServer({
  logLevel: 'silent',
  server: { port: 0, host: '127.0.0.1', hmr: false },
});
const executablePath = process.env['EOTBIT_CHROMIUM'];
const browser = await chromium.launch({
  headless: false,
  ...(executablePath ? { executablePath } : { channel: 'chrome' }),
});
try {
  await server.listen();
  const home = server.resolvedUrls?.local[0];
  assert(home);
  for (const { chapter, initial, inputs, phase, victory, seed, choose, settled } of visits) {
    if (select && select !== 'all' && Number(select) !== chapter) continue;
    const offset = duel ? Math.max(0, Math.min(phase, victory - Math.ceil(seconds * 60) - 12)) : 0;
    const page = await browser.newPage({
      viewport,
      deviceScaleFactor: 1,
    });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(
      ({ raw, muted }) => {
        localStorage.setItem('eotbit.profile.2026', raw);
        if (muted) localStorage.setItem('eotbit.muted', '1');
      },
      { raw: JSON.stringify(initial), muted: process.argv[6] === 'muted' },
    );
    await page.goto(home + '?stress=field' + (choose ? '&choose' : '') + qualityQuery, {
      waitUntil: 'networkidle',
    });
    const display = await displaySample(page);
    await page.keyboard.press('KeyZ');
    await startPlayback(page, inputs, false);
    await page.evaluate((start) => window.__EOTBIT_SAMPLE__!.seek!(start), offset);
    const result = await page.evaluate(async (duration) => {
      const m = window.__EOTBIT_SAMPLE__!;
      if (document.hidden) throw Error('측정 창이 숨겨져 있습니다.');
      let shots = 0,
        draws = 0;
      m.waiting = false;
      const gl = document.querySelector('canvas')!.getContext('webgl2')!;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const intervals: number[] = [];
      let prev = performance.now();
      const first = prev;
      while (prev - first < duration) {
        const now = await new Promise<number>((r) => requestAnimationFrame(r));
        if (document.hidden) throw Error('측정 중 창이 숨겨졌습니다.');
        if (now > prev) intervals.push(now - prev);
        shots = Math.max(shots, m.shots);
        draws = Math.max(draws, m.draws);
        prev = now;
      }
      m.waiting = true;
      intervals.sort((a, b) => a - b);
      return {
        gpu: ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : 'unknown',
        frames: intervals.length,
        shots,
        draws,
        over: intervals.filter((ms) => ms > 1000 / 60).length,
        tick: m.tick,
        hp: m.hp,
        mean: (prev - first) / intervals.length,
        p95: intervals[Math.floor(intervals.length * 0.95)],
      };
    }, seconds * 1000);
    assert.deepEqual(errors, []);
    assert(result.tick > offset && result.tick < victory, '측정 중 결투 이탈');
    if (duel) assert(result.hp > 0, '측정 중 사망');
    // 측정 뒤에도 원래 입력을 끝까지 진행해 다른 전투를 재고 있지 않았는지 확인한다.
    if (duel) {
      const raw = await page.evaluate((at) => {
        window.__EOTBIT_SAMPLE__!.seek!(at);
        return localStorage.getItem('eotbit.profile.2026');
      }, victory + 1);
      assert(raw);
      assert.partialDeepStrictEqual(JSON.parse(raw), {
        seed,
        stageId: chapter,
        bosses: { eclipse: true },
        completions: settled.completions,
        build: settled.build,
        heals: settled.heals,
        resonance: settled.resonance,
      });
    }
    console.log(
      JSON.stringify({ seed, chapter, offset, version: browser.version(), ...display, ...result }),
    );
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
