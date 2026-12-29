import { checkModels } from './models';
import { quality, viewport, qualityQuery } from './display';
import assert from 'node:assert/strict';
import { openPlayBrowser } from './browser';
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
    { hum: 'white-hum', charge: 0, perfect: 0, parry: 0, rhythm: 3, switch: 1, burst: 2, cool: 0 },
  ],
]);
if (!paths.length) paths.push('saber-monolith');
const server = await createServer({
  logLevel: 'silent',
  server: { port: 0, host: '127.0.0.1', hmr: false },
});
const browser = await openPlayBrowser(process.env['EOTBIT_WINDOW'] === '1');
try {
  await server.listen();
  const origin = server.resolvedUrls!.local[0]!;
  for (const path of paths) {
    const { seed, mode, scene, initialSave, steps } = await readScenario(path);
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
    await page.goto(
      origin +
        '?segment=1&seed=' +
        seed +
        '&stress=' +
        (training ? 'diagnostic-duel' : 'field') +
        (scene ? '&scene=' + scene : '') +
        (scene === 'rated' ? '&choose' : '') +
        qualityQuery,
      {
        waitUntil: 'domcontentloaded',
      },
    );
    await checkModels(page, training ? 'training' : undefined);
    await page.waitForFunction(() => (window.__EOTBIT_SAMPLE__?.frames ?? 0) > 0);
    assert.equal(await page.locator('canvas').getAttribute('data-quality'), quality);
    const inputs = steps.map((s) => ({ input: s.input ?? [], ticks: s.ticks }));
    if (training)
      inputs.unshift({
        ticks: 1,
        input: [
          { kind: 'key', code: 'KeyR', down: true },
          { kind: 'key', code: 'KeyR', down: false },
        ],
      });
    await startPlayback(page, inputs, false);
    const offset = training ? 0 : Math.max(0, ticks - 360);
    if (!training) await page.evaluate((t) => window.__EOTBIT_SAMPLE__!.seek!(t), offset);
    await page.keyboard.press('KeyN');
    await page.waitForTimeout(350);
    const startTick = await page.evaluate(() => {
      const sample = window.__EOTBIT_SAMPLE__!;
      sample.waiting = false;
      return sample.tick;
    });
    const endTick = startTick + (training ? ticks + 1 : ticks - offset);
    await page.waitForFunction((end) => {
      const sample = window.__EOTBIT_SAMPLE__!;
      if (document.hidden) throw Error('재생 중 창이 숨겨졌습니다.');
      if (sample.tick < end) return false;
      sample.waiting = true;
      return true;
    }, endTick);
    const result = await page.evaluate(() => {
      const { tick, hp } = window.__EOTBIT_SAMPLE__!;
      return { tick, hp };
    });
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
        viewport,
        quality,
        startTick,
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
    assert(result.hp > 0);
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
