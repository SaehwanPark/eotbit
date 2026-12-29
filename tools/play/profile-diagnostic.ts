import { displaySample, viewport, qualityQuery } from './display';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { openPlayBrowser } from './browser';
import { createServer } from 'vite';
import { z } from 'zod';
import { combatLoop, fieldRoute, startPlayback } from './profileInput';
import { traceMemory } from './trace';

const seconds = z.coerce
  .number()
  .int()
  .min(5)
  .max(1800)
  .parse(process.argv[2] ?? 30);
const scene = z.enum(['shots', 'duel', 'field']).parse(process.argv[3]);
const field =
  scene === 'field' ? await fieldRoute(z.string().min(1).parse(process.argv[4])) : undefined;
const route = field?.route;
const browser = await openPlayBrowser(process.env['EOTBIT_WINDOW'] === '1');
const server = await createServer({
  logLevel: 'silent',
  server: { port: 0, host: '127.0.0.1', hmr: false },
});
try {
  await server.listen();
  const origin = server.resolvedUrls?.local[0];
  if (!origin) throw new Error('Vite 로컬 주소가 필요합니다.');
  const page = await browser.newPage({
    viewport,
    deviceScaleFactor: 1,
  });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  const params = new URLSearchParams({ stress: field ? 'field' : 'diagnostic-' + scene });
  if (field) {
    params.set('segment', '1');
    if (field.scene) params.set('scene', field.scene);
    if (field.scene === 'rated') params.set('choose', '1');
    if (field.initialSave)
      await page.addInitScript(
        (raw) => localStorage.setItem('eotbit.profile.2026', raw),
        JSON.stringify(field.initialSave),
      );
  }
  await page.goto(origin + '?' + params + qualityQuery, { waitUntil: 'domcontentloaded' });
  const display = await displaySample(page);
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
  console.log('진단 전용 rAF 간격', scene, seconds);
  if (scene === 'duel')
    await page.waitForFunction(() => window.__EOTBIT_SAMPLE__!.heals >= 2, undefined, {
      timeout: 40000,
    });
  await page.screenshot({ path: folder + '/scene.png' });
  await page.waitForTimeout(5000);
  if (route) await startPlayback(page, route, false);
  const cdp = await page.context().newCDPSession(page);
  const endTrace = await traceMemory(cdp);
  const progress = setInterval(() => {
    void page
      .evaluate(() => {
        const { tick, hp, resonance, heals, clears } = window.__EOTBIT_SAMPLE__!;
        return { tick, hp, resonance, heals, clears };
      })
      .then((value) => console.log('진행', value))
      .catch(() => clearInterval(progress));
  }, 60000);
  progress.unref();
  const samples = await page.evaluate((duration) => {
    if (!window.__EOTBIT_SAMPLE__) throw new Error('측정 장면이 준비되지 않았습니다.');
    return window.__EOTBIT_SAMPLE__.measure(duration);
  }, seconds);
  clearInterval(progress);
  const { gc, heap } = await endTrace();
  const intervals = await page.evaluate(() => {
    const data = window.__EOTBIT_SAMPLE__?.intervals;
    if (!data) throw new Error('프레임 간격 기록을 찾지 못했습니다.');
    return Array.from(data);
  });
  if (route) {
    if (samples.resources.at(-1)?.clears) await page.locator('#ending').waitFor();
    await page.screenshot({ path: folder + '/last.png' });
  }
  const sorted = intervals.slice().sort((a, b) => a - b);
  const summary = {
    scene,
    route: route ? process.argv[4] : undefined,
    seed: 2026,
    browser: browser.version(),
    gpu,
    ...display,
    durationMs: samples.elapsed,
    shots: [samples.minShots, samples.maxShots],
    visible: samples.visible,
    frames: samples.renders,
    ticks: samples.ticks,
    ticksPerSecond: (samples.ticks * 1000) / samples.elapsed,
    fps: (samples.renders * 1000) / samples.elapsed,
    p95ms: sorted[Math.ceil(sorted.length * 0.95) - 1],
    p99ms: sorted[Math.ceil(sorted.length * 0.99) - 1],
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
      { summary, intervals, stalls: samples.stalls, resources: samples.resources, gc, heap },
      null,
      2,
    ),
  );
  // 짧은 측정도 허용한다. 기본 완주 경로 전체를 지정하면 제한 시간 안에 엔딩이 필요하다.
  const fullRoute =
    route &&
    process.argv[4] === 'journey' &&
    seconds * 60 >= route.reduce((sum, step) => sum + step.ticks, 0);
  if (
    !samples.visible ||
    intervals.length !== samples.renders ||
    (fullRoute && summary.last?.clears !== 1) ||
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
