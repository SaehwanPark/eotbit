import assert from 'node:assert/strict';
import { chromium, type Page } from 'playwright-core';
import { createServer } from 'vite';
import { z } from 'zod';
import { displaySample, viewport, quality, qualityQuery } from './display';
import { startPlayback } from './profileInput';
import { readScenario } from './scenario';

// 같은 전투의 준비 구간을 건너뛰되 이동·전조·피격을 일으킨 입력은 모두 보낸다.
const resources = process.argv[5] === '--resources';
const [source, from, to] = z
  .tuple([z.string(), z.coerce.number().int().nonnegative(), z.coerce.number().int().positive()])
  .parse(process.argv.slice(2, resources ? 5 : undefined));
const { seed, mode, scene, initialSave, steps } = await readScenario(source);
assert(from < to && to <= steps.reduce((n, s) => n + s.ticks, 0));
assert(!steps.some((step) => step.reload), '새로고침 없는 한 구간을 지정하세요.');
const params = new URLSearchParams({
  stress: mode === 'training' ? 'duel' : 'field',
  segment: '1',
  seed: String(seed),
});
if (scene) params.set('scene', scene);
if (scene === 'rated') params.set('choose', '1');
const inputs = steps.map((step) => ({ ticks: step.ticks, input: step.input ?? [] }));

async function prepare(page: Page, origin: string) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.text().startsWith('[model] ')) errors.push(msg.text());
  });
  await page.addInitScript(
    ({ key, raw }) => {
      localStorage.setItem('eotbit.bgmMuted', '1');
      localStorage.setItem('eotbit.effectsMuted', '1');
      if (raw) localStorage.setItem(key, raw);
    },
    { key: 'eotbit.profile.' + seed, raw: JSON.stringify(initialSave) },
  );
  await page.goto(origin + '?' + params + qualityQuery, { waitUntil: 'domcontentloaded' });
  const display = await displaySample(page);
  assert.equal(display.buffer, display.viewport);
  await startPlayback(page, inputs, false);
  await page.evaluate((t) => window.__EOTBIT_SAMPLE__!.seek!(t), from);
  return { display, errors };
}

// 헤드리스에서는 각 고정 틱의 호출·할당 수만 비교한다. 프레임 시간과 로딩을 판정하지 않는다.
async function countResources(page: Page, origin: string) {
  const { errors } = await prepare(page, origin);
  const result = await page.evaluate(
    async ({ from, to }) => {
      const sample = window.__EOTBIT_SAMPLE__!;
      let draws = 0,
        peak = from,
        geometries = 0,
        textures = 0;
      for (let t = from; t <= to; t++) {
        if (t > from) sample.seek!(t);
        await new Promise(requestAnimationFrame);
        if (sample.tick !== t) throw Error('자원 표본 틱 불일치 ' + t);
        if (sample.draws > draws) {
          draws = sample.draws;
          peak = t;
        }
        geometries = Math.max(geometries, sample.memory.geometries);
        textures = Math.max(textures, sample.memory.textures);
      }
      return { draws, peak, geometries, textures, hp: sample.hp, tick: sample.tick };
    },
    { from, to },
  );
  assert.deepEqual(errors, []);
  return result;
}

async function measure(page: Page, origin: string) {
  const { display, errors } = await prepare(page, origin);
  await page.waitForTimeout(600);
  const cdp = await page.context().newCDPSession(page);
  const result = await page.evaluate(
    async ({ from, to }) => {
      const m = window.__EOTBIT_SAMPLE__!;
      const gl = document.querySelector('canvas')!.getContext('webgl2')!;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const gpu = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : 'unknown';
      let prev = await new Promise<number>((resolve) => requestAnimationFrame(resolve));
      const start = prev;
      if (m.tick !== from) throw Error('시작 틱 불일치');
      const frames: number[] = [];
      let draws = 0;
      m.waiting = false;
      while (m.tick < to) {
        if (document.hidden || prev - start > (to - from) * 50 + 1000)
          throw Error('창 숨김 또는 재생 중단');
        const now = await new Promise<number>((resolve) => requestAnimationFrame(resolve));
        frames.push(now - prev);
        prev = now;
        draws = Math.max(draws, m.draws);
      }
      m.waiting = true;
      frames.sort((a, b) => a - b);
      return {
        gpu,
        tick: m.tick,
        hp: m.hp,
        resonance: m.resonance,
        shots: m.shots,
        frames: frames.length,
        fps: (frames.length * 1000) / (prev - start),
        p95: frames[Math.floor(frames.length * 0.95)]!,
        over25: frames.filter((n) => n > 25).length,
        draws,
        ...m.memory,
      };
    },
    { from, to },
  );
  const heapBytes = (await cdp.send('Runtime.getHeapUsage')).usedSize;
  assert.deepEqual(errors, []);
  return { ...display, ...result, heapBytes };
}

const server = await createServer({
  server: { port: 0, host: '127.0.0.1', hmr: false },
  logLevel: 'silent',
});
const executablePath = process.env['EOTBIT_CHROMIUM'];
const browser = await chromium.launch({
  headless: resources,
  ...(executablePath
    ? { executablePath }
    : resources
      ? { args: ['--enable-gpu'] }
      : { channel: 'chrome' }),
});
try {
  await server.listen();
  const origin = server.resolvedUrls?.local[0];
  assert(origin);
  for (let round = 1; round <= 3; round++) {
    const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
    if (resources) {
      const sample = await countResources(page, origin);
      console.log(
        JSON.stringify({ source, seed, from, to, quality, viewport, headless: true, ...sample }),
      );
      assert(sample.draws > 0 && sample.draws <= 100);
      break;
    }
    const sample = await measure(page, origin);
    console.log(
      JSON.stringify({ source, seed, from, to, round, chrome: browser.version(), ...sample }),
    );
    if (
      sample.fps < 60 ||
      sample.p95 > 16.7 ||
      sample.over25 > sample.frames * 0.005 ||
      sample.draws > 100
    )
      process.exitCode = 1;
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
