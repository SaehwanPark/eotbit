import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { createServer } from 'vite';
import { z } from 'zod';
import { openPlayBrowser } from './browser';
import { checkModels } from './models';
import { planP0 } from './planP0';
import { summarize, validateEvents } from './profileStats';
import { quality, viewport } from './display';

// Full, uninterrupted real-time game by default. A duration is only a smoke test.
const args = process.argv.slice(2);
assert(args.length <= 1, '합성 장면은 pnpm run profile:diagnostic 명령에 지정하세요.');
const seconds = z.coerce.number().int().min(5).max(600).optional().parse(args[0]);
assert(quality === 'high' && viewport.height === 1080, '기본 실전은 1920×1080 High 전용입니다.');
const plan = planP0();
const windowed = process.env['EOTBIT_WINDOW'] === '1';
const browser = await openPlayBrowser(windowed);
const server = await createServer({
  logLevel: 'silent',
  server: { port: 0, host: '127.0.0.1', hmr: false },
});
try {
  await mkdir('.playtest', { recursive: true });
  const folder = await mkdtemp('.playtest/profile-');
  console.log(
    folder,
    windowed ? '전경 요청' : '헤드리스 기능 확인',
    seconds ? '부분 재생' : '1장 실전 전체',
  );
  await server.listen();
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().startsWith('[model]')) errors.push(m.text());
  });
  const session = await page.context().newCDPSession(page);
  await session.send('Emulation.setFocusEmulationEnabled', { enabled: false });
  await page.goto(server.resolvedUrls!.local[0]! + '?stress&hold', {
    waitUntil: 'domcontentloaded',
  });
  const assets = await checkModels(page, 'windgap');
  await page.waitForFunction(
    () => window.__EOTBIT_SAMPLE__?.recording && window.__EOTBIT_SAMPLE__.frames > 0,
  );
  const env = await page.evaluate(() => {
    const canvas = document.querySelector('canvas')!;
    const gl = canvas.getContext('webgl2')!;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return {
      ready: performance.now(),
      w: gl.drawingBufferWidth,
      h: gl.drawingBufferHeight,
      dpr: devicePixelRatio,
      q: canvas.dataset['quality'],
      focus: document.hasFocus(),
      hidden: document.hidden,
      gpu: ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : 'unknown',
    };
  });
  console.log(env, assets);
  assert(
    env.focus &&
      !env.hidden &&
      env.w === 1920 &&
      env.h === 1080 &&
      env.dpr === 1 &&
      env.q === 'high',
  );
  await page.keyboard.press('KeyZ');
  const result = await page.evaluate(
    async (duration) => {
      const m = window.__EOTBIT_SAMPLE__!;
      const result = m.recording!;
      const start = performance.now();
      m.waiting = false;
      while (!result.done && !result.interrupted && performance.now() - start < duration)
        await new Promise((resolve) => setTimeout(resolve, 150));
      m.waiting = true;
      return { ...result, start };
    },
    (seconds ?? 600) * 1000,
  );
  const evidence = {
    version: browser.version(),
    windowed,
    env,
    assets,
    routeSha: plan.digest,
    expectedEventSha: plan.eventDigest,
    errors,
    ...result,
  };
  await writeFile(folder + '/result.json', JSON.stringify(evidence));
  await page.screenshot({ path: folder + '/last.png' });
  assert.deepEqual(errors, []);
  assert(
    !result.interrupted && (seconds || result.done),
    '포커스, 화면, 실제 버퍼 또는 완주를 확인하세요.',
  );
  const last = result.rows.at(-1)![0];
  validateEvents(
    plan.events.filter((e) => e.tick <= last),
    result.events,
  );
  console.log('사건 일치', result.events.length, '종료 틱', last, '완주', result.done);
  if (windowed && !seconds && /Apple M3 Max/.test(env.gpu) && env.gpu.includes('Metal')) {
    console.log('앱 렌더 반환과 콜백 간격입니다. 전경 확인과 별도 제출·표시 추적이 필요합니다.');
    console.dir(summarize(result.rows), { depth: null });
  }
} finally {
  await browser.close();
  await server.close();
}
