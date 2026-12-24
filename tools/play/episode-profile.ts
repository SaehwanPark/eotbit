import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { z } from 'zod';
import { readScenario } from './scenario';
import { startPlayback } from './profileInput';

const source = process.argv[2]!;
const seconds = z.coerce
  .number()
  .min(5)
  .max(600)
  .parse(process.argv[3] ?? 15);
const route = await readScenario(source);
const data = z
  .object({
    samples: z.array(z.array(z.object({ tick: z.number(), journey: z.json().optional() }))),
  })
  .parse(JSON.parse(await readFile(source, 'utf8')));
const visits = data.samples[0]!.filter((x) => x.tick === 0);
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
  let start = 0;
  for (const v of visits) {
    const chapter = z.object({ stageId: z.number() }).parse(v.journey).stageId;
    const next = route.steps.findIndex((s, i) => i > start && s.reload);
    const inputs = route.steps
      .slice(start, next < 0 ? undefined : next)
      .map((s) => ({ input: s.input ?? [], ticks: s.ticks }));
    start = next;
    if (inputs.length < 3 || (process.argv[4] && Number(process.argv[4]) !== chapter)) continue;
    const page = await browser.newPage({
      viewport: { width: 1280, height: 720 },
      deviceScaleFactor: 1,
    });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(
      (raw) => localStorage.setItem('eotbit.profile.2026', raw),
      JSON.stringify(v.journey),
    );
    await page.goto(home + '?stress=field', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => !!window.__EOTBIT_SAMPLE__);
    await page.keyboard.press('KeyZ');
    await startPlayback(page, inputs, false);
    const result = await page.evaluate(async (duration) => {
      const m = window.__EOTBIT_SAMPLE__!;
      m.waiting = false;
      const gl = document.querySelector('canvas')!.getContext('webgl2')!;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const intervals: number[] = [];
      let prev = performance.now();
      const first = prev;
      while (prev - first < duration) {
        const now = await new Promise<number>((r) => requestAnimationFrame(r));
        if (now > prev) intervals.push(now - prev);
        prev = now;
      }
      intervals.sort((a, b) => a - b);
      return {
        gpu: ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : 'unknown',
        frames: intervals.length,
        tick: m.tick,
        hp: m.hp,
        mean: (prev - first) / intervals.length,
        p95: intervals[Math.floor(intervals.length * 0.95)],
      };
    }, seconds * 1000);
    assert.deepEqual(errors, []);
    assert(result.tick > 0);
    console.log(JSON.stringify({ chapter, ...result }));
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
