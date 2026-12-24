import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import type { Cue } from '../../src/shell/audio/cues';
import { installAudioProbe } from './audioProbe';

declare global {
  interface Window {
    emitBatch: (names: Cue[], tick: number) => void;
    humLevel?: () => number;
  }
}

// 여덟 칸을 동시에 채우기 위해 테스트 서버에서만 재생 입구를 연다.
// 시뮬레이션 이벤트를 만들어 넣지 않고 실제 Howler → Web Audio 출력까지 본다.
const server = await createServer({
  cacheDir: '.playtest/saber-mix-vite',
  logLevel: 'silent',
  server: { host: '127.0.0.1', port: 0, hmr: false },
  plugins: [
    {
      name: 'measure-saber-mix',
      enforce: 'pre',
      transform(code, id) {
        if (id.endsWith('/src/shell/audio/soundDirector.ts'))
          return code.replace(
            '  return { playSound, stop, sustain };',
            '  window.emitBatch = (names, tick) => names.forEach(name => emit(name, tick, 0));\n$&',
          );
        if (id.endsWith('/src/shell/audio/saberHum.ts'))
          return code.replace(
            '    active = { color, source, gain };',
            '$&\n    window.humLevel = () => gain.gain.value;',
          );
        return;
      },
    },
  ],
});
const executablePath = process.env['EOTBIT_CHROMIUM'];
const browser = await chromium.launch(executablePath ? { executablePath } : { channel: 'chrome' });
try {
  await server.listen();
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await installAudioProbe(page);
  await page.goto(server.resolvedUrls!.local[0] + '?playtest&seed=2026', {
    waitUntil: 'networkidle',
  });
  assert.deepEqual(errors, []);
  await page.waitForFunction(() => !!window.__EOTBIT_PLAY__);
  await page.keyboard.press('m');
  const state = () => page.evaluate(() => ({ ...window.audioProbe(), level: window.humLevel?.() }));
  const advance = (ticks = 1) =>
    page.evaluate((n) => window.__EOTBIT_PLAY__!.advance(n).tick, ticks);
  const play = (names: Cue[], tick: number) =>
    page.evaluate(({ names, tick }) => window.emitBatch(names, tick), { names, tick });
  await page.waitForTimeout(250);
  const start = await advance();
  const baseline = process.argv.includes('--before');
  if (!baseline) await page.evaluate(() => window.indexSaberClips());
  await page.waitForTimeout(150);
  const idle = await state();
  const full: Cue[] = [
    'whiteAim',
    'blackAim',
    'crash',
    'triple',
    'whiteFinish',
    'blackFinish',
    'whiteShatter',
    'blackShatter',
  ];
  await play(full, start);
  const busy = await state();
  assert.deepEqual(
    busy.playing.filter((s) => s !== 'hum'),
    full,
  );
  const tick = await advance();
  await page.waitForTimeout(100);
  const pressure = await state();
  const priority: Cue[] = ['charge', 'parry', 'perfect', 'rhythm'];
  await play(priority, tick);
  await page.waitForTimeout(50);
  const result = await state();
  const heard = result.starts.slice(busy.starts.length);
  console.log('여덟 효과가 겹친 뒤', {
    heard,
    playing: result.playing,
    hum: [idle.level, pressure.level],
  });
  assert.deepEqual(heard, baseline ? priority.slice(0, 2) : priority);
  assert.equal(result.active - result.hums.length, 8);
  if (!baseline) {
    assert(idle.level && pressure.level && pressure.level < idle.level * 0.25);
    assert(priority.every((name) => result.playing.includes(name)));
  }
  await page.keyboard.press('m');
  await page.waitForFunction(() => !window.audioProbe().active);
  if (!baseline) {
    // 방전 6틱 후에 냉각까지 겹친 경우, 두 여음이 끝나고 다른 여섯 소리는 남는다.
    await page.keyboard.press('m');
    const at = await advance();
    const retained = full.slice(0, 6);
    await play([...retained, 'burst'], at);
    const after = await advance(6);
    await play(['cool'], after);
    assert.equal((await state()).active, 9);
    await advance();
    await page.waitForFunction(() => window.audioProbe().active <= 7);
    const quiet = await state();
    assert.deepEqual(
      quiet.playing.filter((name) => name !== 'hum'),
      retained,
    );
    console.log('냉각과 방전 잔향을 낮춘 뒤', quiet.playing);
    await page.waitForFunction(() => window.audioProbe().active === 1);
    // 시뮬레이션이 멈춰도 재생이 끝난 여덟 칸은 바로 재사용한다.
    await play(['foot', 'step', 'swing', 'absorb', 'stone', 'brake', 'spark', 'shrine'], after + 1);
    assert.equal((await state()).active, 9);
    await page.keyboard.press('m');
    await page.waitForFunction(() => !window.audioProbe().active);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
