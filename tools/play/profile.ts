import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { z } from 'zod';
import { combatLoop, quickRoute, startPlayback } from './profileInput';
import { traceMemory } from './trace';

const seconds = z.coerce
  .number()
  .int()
  .min(5)
  .max(1800)
  .parse(process.argv[2] ?? 30);
const scene = z.enum(['shots', 'duel', 'field']).parse(process.argv[3] ?? 'shots');
const executablePath = process.env['EOTBIT_CHROMIUM'];
const browser = await chromium.launch({
  headless: false,
  ...(executablePath ? { executablePath } : { channel: 'chrome' }),
});
const server = await createServer({
  logLevel: 'silent',
  server: { port: 0, host: '127.0.0.1', hmr: false },
});
try {
  await server.listen();
  const origin = server.resolvedUrls?.local[0];
  if (!origin) throw new Error('Vite 로컬 주소가 필요합니다.');
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
  });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto(origin + '?stress=' + scene, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.__EOTBIT_SAMPLE__);
  await page.keyboard.press('KeyZ');
  if (scene === 'shots') await page.waitForFunction(() => window.__EOTBIT_SAMPLE__?.shots === 300);
  if (scene === 'duel') await startPlayback(page, await combatLoop(), true);
  const gpu = await page.evaluate(() => {
    const gl = document.querySelector('canvas')?.getContext('webgl2');
    const extension = gl?.getExtension('WEBGL_debug_renderer_info');
    return gl && extension ? String(gl.getParameter(extension.UNMASKED_RENDERER_WEBGL)) : 'unknown';
  });
  await mkdir('.playtest', { recursive: true });
  const folder = await mkdtemp('.playtest/profile-');
  console.log(browser.version(), gpu, folder);
  console.log('측정', scene, seconds);
  if (scene === 'duel')
    await page.waitForFunction(() => window.__EOTBIT_SAMPLE__!.heals >= 2, undefined, {
      timeout: 40000,
    });
  await page.screenshot({ path: folder + '/scene.png' });
  await page.waitForTimeout(5000);
  const cdp = await page.context().newCDPSession(page);
  const endTrace = await traceMemory(cdp);
  if (scene === 'field') await startPlayback(page, await quickRoute(), false);
  const samples = await page.evaluate((duration) => {
    if (!window.__EOTBIT_SAMPLE__) throw new Error('측정 장면이 준비되지 않았습니다.');
    return window.__EOTBIT_SAMPLE__.measure(duration);
  }, seconds);
  const { gc, heap } = await endTrace();
  const sorted = samples.intervals.slice().sort((a, b) => a - b);
  const summary = {
    scene,
    seed: 2026,
    browser: browser.version(),
    gpu,
    viewport: '1280×720',
    durationMs: samples.elapsed,
    shots: [samples.minShots, samples.maxShots],
    visible: samples.visible,
    frames: samples.renders,
    ticks: samples.ticks,
    ticksPerSecond: (samples.ticks * 1000) / samples.elapsed,
    fps: (samples.renders * 1000) / samples.elapsed,
    p95ms: sorted[Math.floor(sorted.length * 0.95)],
    p99ms: sorted[Math.floor(sorted.length * 0.99)],
    maxFrameMs: sorted.at(-1),
    framesOver25ms: sorted.filter((t) => t > 25).length,
    maxDraws: samples.maxDraws,
    peakTick: samples.peakTick,
    framesOver100: samples.framesOver100,
    first: samples.resources[0],
    last: samples.resources.at(-1),
    heapMiB: [
      heap[0]!.used,
      Math.min(...heap.map((h) => h.used)),
      Math.max(...heap.map((h) => h.used)),
      heap.at(-1)!.used,
    ].map((v) => Number((v / 1048576).toFixed(2))),
    collections: gc.length,
    maxGCMs: gc.reduce((max, e) => Math.max(max, e.dur / 1000), 0),
    gcOver4ms: gc.filter((e) => e.dur >= 4000).length,
    errors,
  };
  console.log(summary);
  await writeFile(
    folder + '/result.json',
    JSON.stringify(
      { summary, intervals: samples.intervals, resources: samples.resources, gc, heap },
      null,
      2,
    ),
  );
  if (
    !samples.visible ||
    (scene === 'shots' && (samples.minShots !== 300 || samples.maxShots !== 300)) ||
    (scene === 'duel' &&
      (summary.last?.hp !== 100 ||
        summary.last.heals - summary.first!.heals < Math.floor(samples.ticks / 600))) ||
    errors.length > 0
  )
    process.exitCode = 1;
} finally {
  await browser.close();
  await server.close();
}
