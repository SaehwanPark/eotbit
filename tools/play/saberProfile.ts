import { displaySample, viewport, qualityQuery } from './display';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { installAudioProbe } from './audioProbe';
import { startPlayback } from './profileInput';
import { readScenario } from './scenario';

const paths = process.argv.slice(2);
const expected = new Map([
  [
    'saber-monolith',
    { hum: 'black-hum', charge: 1, perfect: 1, parry: 1, rhythm: 1, switch: 0, burst: 1, cool: 0 },
  ],
  [
    'tools/play/scenarios/saber-eclipse.json',
    { hum: 'white-hum', charge: 1, perfect: 0, parry: 1, rhythm: 1, switch: 0, burst: 1, cool: 0 },
  ],
  [
    'tools/play/scenarios/saber-cancel.json',
    { hum: 'white-hum', charge: 0, perfect: 0, parry: 0, rhythm: 12, switch: 4, burst: 8, cool: 0 },
  ],
]);
if (!paths.length) paths.push(...expected.keys());
const executablePath = process.env['EOTBIT_CHROMIUM'];
const server = await createServer({
  logLevel: 'silent',
  server: { port: 0, host: '127.0.0.1', hmr: false },
});
const browser = await chromium.launch({
  headless: false,
  ...(executablePath ? { executablePath } : { channel: 'chrome' }),
});
try {
  await server.listen();
  const origin = server.resolvedUrls!.local[0]!;
  for (const path of paths) {
    const { seed, mode, initialSave, steps } = await readScenario(path);
    assert(seed === 2026 && !steps.some((s) => s.reload));
    const training = mode === 'training';
    const ticks = steps.reduce((n, s) => n + s.ticks, 0);
    const page = await browser.newPage({
      viewport,
      deviceScaleFactor: 1,
    });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await installAudioProbe(page);
    await page.addInitScript(
      (raw) => {
        // 이동 구간을 빨리 감는 동안에는 재생하지 않는다. 검과 빔 이외의 루프도 제외한다.
        localStorage.setItem('eotbit.bgmMuted', '1');
        localStorage.setItem('eotbit.effectsMuted', '1');
        localStorage.setItem('eotbit.bgm', '0');
        if (raw) localStorage.setItem('eotbit.profile.2026', raw);
      },
      initialSave ? JSON.stringify(initialSave) : '',
    );
    await page.goto(origin + '?stress=' + (training ? 'duel' : 'field') + qualityQuery, {
      waitUntil: 'domcontentloaded',
    });
    const display = await displaySample(page);
    await page.evaluate(() => {
      window.__EOTBIT_SAMPLE__!.waiting = true;
    });
    const inputs = steps.map((s) => ({ input: s.input ?? [], ticks: s.ticks }));
    if (training)
      inputs.unshift({
        ticks: 1,
        input: [
          { kind: 'key', code: 'KeyR', down: true },
          { kind: 'key', code: 'KeyR', down: false },
        ],
      });
    await startPlayback(page, inputs, training);
    const offset = training ? 0 : Math.max(0, ticks - 360);
    if (!training) await page.evaluate((t) => window.__EOTBIT_SAMPLE__!.seek!(t), offset);
    await page.keyboard.press('KeyN');
    await page.waitForTimeout(350);
    const result = await page.evaluate(
      async ({ length, passes }) => {
        const m = window.__EOTBIT_SAMPLE__!;
        const gl = document.querySelector('canvas')!.getContext('webgl2')!;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const gpu = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : 'unknown';
        const rounds = [];
        let prev = await new Promise<number>((done) => requestAnimationFrame(done));
        const startTick = m.tick;
        m.waiting = false;
        for (let i = 1; i <= passes; i++) {
          const intervals: number[] = [];
          const start = prev;
          let draws = 0;
          while (m.tick < startTick + i * length) {
            if (document.hidden || prev - start > length * 50)
              throw Error('측정 창이 숨겨졌거나 고정 틱이 멈췄습니다.');
            const time = await new Promise<number>((done) => requestAnimationFrame(done));
            intervals.push(time - prev);
            prev = time;
            draws = Math.max(draws, m.draws);
          }
          intervals.sort((a, b) => a - b);
          rounds.push({
            tick: m.tick,
            hp: m.hp,
            frames: intervals.length,
            fps: Math.round((intervals.length * 100000) / (prev - start)) / 100,
            p95: intervals[Math.floor(intervals.length * 0.95)],
            p99: intervals[Math.floor(intervals.length * 0.99)],
            max: intervals.at(-1),
            over25: intervals.filter((n) => n > 25).length,
            draws,
            ...m.memory,
          });
        }
        m.waiting = true;
        return { gpu, startTick, rounds };
      },
      { length: training ? ticks + 1 : ticks - offset, passes: training ? 4 : 1 },
    );
    await page.waitForTimeout(1000);
    const last = await page.evaluate(() => window.audioProbe());
    if (last.hums.length) await page.evaluate(() => window.indexSaberClips());
    const { starts, hums, active, beam } = await page.evaluate(() => window.audioProbe());
    await page.keyboard.press('KeyN');
    await page.waitForFunction(() => !window.audioProbe().active && !window.audioProbe().beam);
    const names = ['charge', 'perfect', 'parry', 'rhythm', 'switch', 'burst', 'cool'];
    const cues = Object.fromEntries(
      names.map((name) => [name, starts.filter((s) => s === name).length]),
    );
    console.log(
      JSON.stringify({
        path,
        version: browser.version(),
        ...display,
        ...result,
        cues,
        remaining: { effects: active - hums.length, hums, beam },
        muted: 0,
      }),
    );
    assert.deepEqual(errors, []);
    assert(active === hums.length && hums.length <= 1 && !beam);
    // 이전 버전에서 읽어 들인 기록은 집계만 한다. 기본 경로는 재생을 시작한 신호와 마지막 검 색도 검사한다.
    const target = expected.get(path);
    if (target) assert.deepEqual({ hum: hums[0], ...cues }, target);
    assert(result.rounds.every((x) => x.hp > 0 && x.fps >= 60));
    if (training && target) {
      const first = result.rounds[0]!;
      assert(
        result.rounds.every(
          (x) => x.geometries === first.geometries && x.textures === first.textures,
        ),
      );
    }
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
