import assert from 'node:assert/strict';
import { readScenario } from './scenario';
import { sendInput } from './session';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { saberCues, spriteMap } from '../../src/shell/audio/cues';

type AudioProbe = {
  starts: string[];
  loops: number[];
  hums: string[];
  active: number;
  beam: number;
  outputMs: number;
};

declare global {
  interface Window {
    audioProbe: () => AudioProbe;
    indexSaberClips: () => Promise<number>;
  }
}

// Howler와 빛칼의 재생 요청이 실제로 Web Audio까지 내려갔는지 확인한다.
// 배포본에는 계측을 추가하지 않는다.
const server = await createServer({
  logLevel: 'silent',
  server: { host: '127.0.0.1', port: 0, hmr: false },
});
await server.listen();
const executablePath = process.env['EOTBIT_CHROMIUM'];
const browser = await chromium.launch({
  ...(executablePath ? { executablePath } : { channel: 'chrome' }),
});
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.setDefaultTimeout(6000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(
    ({ bank, clips }) => {
      const starts: string[] = [];
      // 전환과 반발은 모두 340ms다. 실제 출력과 똑같이 디코딩한 파일에서 표본을 대조한다.
      const labels = new Map<string, string>();
      let sampleRate = 0;
      const pcm = {
        key(buffer: AudioBuffer) {
          const data = buffer.getChannelData(0);
          return [
            buffer.length,
            ...[3, 5, 7, 11].map((n) => data[Math.floor(data.length / n)]),
          ].join('/');
        },
      };
      window.indexSaberClips = async () => {
        const decoder = new OfflineAudioContext(1, 1, sampleRate);
        await Promise.all(
          clips.map(async (name) => {
            const response = await fetch('/saber/' + name + '.wav');
            const buffer = await decoder.decodeAudioData(await response.arrayBuffer());
            labels.set(pcm.key(buffer), name);
          }),
        );
        return labels.size;
      };
      const live = new Set<AudioBufferSourceNode>();
      let outputMs = 0,
        beam = 0;
      const oscillate = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function (...args) {
        beam++;
        this.addEventListener('ended', () => beam--);
        return oscillate.apply(this, args);
      };
      const play = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        const buffer = this.buffer;
        if (buffer && buffer.duration > 0.01) {
          const ms = Math.round(buffer.duration * 1000);
          const offset = Math.round((args[1] ?? 0) * 1000);
          sampleRate = buffer.sampleRate;
          const label = this.loop
            ? 'hum'
            : ms > 3000
              ? Object.entries(bank).find(([, [at]]) => at === offset)?.[0]
              : pcm.key(buffer);
          starts.push(label ?? String(ms));
          live.add(this);
          this.addEventListener('ended', () => live.delete(this));
          if (this.context instanceof AudioContext)
            outputMs = 1000 * (this.context.baseLatency + this.context.outputLatency);
        }
        return play.apply(this, args);
      };
      window.audioProbe = () => ({
        starts: starts.map((key) => labels.get(key) ?? key),
        hums: Array.from(live)
          .filter((source) => source.loop && source.buffer)
          .map((source) => labels.get(pcm.key(source.buffer!)) ?? '미확인'),
        active: live.size,
        beam,
        outputMs,
        loops: Array.from(live)
          .filter((source) => source.loop)
          .map((source) => source.playbackRate.value),
      });
    },
    { bank: spriteMap(), clips: [...Object.keys(saberCues), 'white-hum', 'black-hum'] },
  );
  const url = server.resolvedUrls!.local[0];
  const state = () => page.evaluate(() => window.audioProbe());
  const loops = (n: number) =>
    page.waitForFunction((n) => window.audioProbe().loops.length === n, n);
  const step = (n = 1) => page.evaluate((n) => window.__EOTBIT_PLAY__!.advance(n).player, n);
  await page.goto(url + '?playtest&seed=2026', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.__EOTBIT_PLAY__);
  await page.keyboard.press('m');
  await page.waitForFunction(() => {
    window.__EOTBIT_PLAY__!.advance(1);
    return window.audioProbe().loops.length === 1;
  });
  assert.equal(
    await page.evaluate(() => window.indexSaberClips()),
    Object.keys(saberCues).length + 2,
  );
  assert.deepEqual((await state()).hums, ['white-hum']);
  await page.waitForTimeout(2100);
  assert.equal((await state()).starts.filter((x) => x === 'hum').length, 1);
  await page.keyboard.down('w');
  await step(6);
  await page.keyboard.down('v');
  assert.equal((await step(35)).sprinting, true);
  await page.waitForTimeout(125);
  const rate = (await state()).loops[0]!;
  assert(Math.abs(rate - 1) > 0.001 && Math.abs(rate - 1) < 0.03);
  await page.keyboard.up('v');
  await page.keyboard.up('w');
  await step(9);
  assert.equal((await state()).starts.filter((x) => x === 'brake').length, 1);
  await page.keyboard.press('ShiftLeft');
  assert.equal((await step()).polarity, 'black');
  await loops(1);
  assert.equal((await state()).starts.filter((x) => x === 'hum').length, 2);
  assert.deepEqual((await state()).hums, ['black-hum']);
  await page.keyboard.press('r');
  assert.equal((await step()).polarity, 'white');
  await loops(1);
  await page.keyboard.press('Tab');
  await step(299);
  await page.mouse.move(640, 360);
  await page.mouse.down({ button: 'right' });
  await step(67);
  const absorbing = await state();
  assert.equal(absorbing.loops.length, 1);
  assert.equal(absorbing.beam, 3);
  await step(30);
  await page.mouse.up({ button: 'right' });
  await step(8);
  await page.waitForFunction(() => window.audioProbe().beam === 0);
  assert.equal((await state()).loops.length, 1);
  await page.mouse.down({ button: 'right' });
  await step(7);
  await page.mouse.up({ button: 'right' });
  const releaseAt = (await state()).starts.length;
  await page.keyboard.press('f');
  assert.equal((await step()).action.kind, 'RELEASE_MELEE');
  await step(18);
  const release = (await state()).starts.slice(releaseAt);
  assert.deepEqual(release, ['slash', 'whiteShatter']);
  const swordSounds = async (from: number) =>
    (await state()).starts
      .slice(from)
      .filter((cue) => !['hurt', 'white', 'black', 'foot'].includes(cue));
  for (const [kind, expected] of [
    ['반대 색', ['snap', 'sear']],
    ['동색', ['snap', 'rebound']],
    ['두 표적', ['snap', 'sear']],
    ['허공', ['snap']],
    ['공중', ['swing']],
  ] as const) {
    await page.keyboard.press('r');
    await step();
    if (kind === '동색') {
      await page.keyboard.press('ShiftLeft');
      await step();
    }
    if (kind === '두 표적') {
      await page.keyboard.down('a');
      await step(18);
      await page.keyboard.up('a');
    }
    if (kind === '동색' || kind === '반대 색' || kind === '두 표적') {
      await page.keyboard.down('w');
      await page.keyboard.down('v');
      await step(kind === '두 표적' ? 46 : 35);
      await page.keyboard.up('v');
      await page.keyboard.up('w');
    }
    if (kind === '공중') await page.keyboard.press('Space');
    const start = (await state()).starts.length;
    await page.mouse.click(640, 360);
    await step(11);
    assert.deepEqual((await state()).starts.slice(start), expected, kind);
    if (kind === '공중') continue;
    await step(16);
    const second = (await state()).starts.length;
    await page.mouse.click(640, 360);
    await step(11);
    assert.deepEqual(await swordSounds(second), ['rise', ...expected.slice(1)], kind + ' 2격');
    await step(15);
    const third = (await state()).starts.length;
    await page.mouse.click(640, 360);
    await step(15);
    const contact = kind === '허공' ? ['slam'] : ['slam', ...expected.slice(1), 'burst'];
    assert.deepEqual(await swordSounds(third), contact, kind + ' 3격 판정');
    await step(10);
    if (kind === '허공') contact.push('cool');
    assert.deepEqual(await swordSounds(third), contact, kind + ' 3격 회복');
  }
  for (const name of ['saber-ignite', 'saber-cancel']) {
    await page.keyboard.press('r');
    await step();
    const route = await readScenario('tools/play/scenarios/' + name + '.json');
    let count = 0;
    for (const part of route.steps) {
      const before = (await state()).starts.length;
      for (const event of part.input ?? []) await sendInput(page, event);
      const { player, changes, color, message } = await page.evaluate((ticks) => {
        const session = window.__EOTBIT_PLAY__!;
        const start = session.observe().events.length;
        const { events, player } = session.advance(ticks);
        return {
          player,
          changes: events.slice(start).filter((e) => e.type === 'POLARITY_SWITCHED'),
          color: document.getElementById('polarity')!.textContent,
          message: document.getElementById('cue')!.textContent,
        };
      }, part.ticks);
      const switched = (await state()).starts
        .slice(before)
        .filter((x) => x === 'rhythm' || x === 'switch');
      assert.deepEqual(
        switched,
        changes.map((e) => (e.isRhythm ? 'rhythm' : 'switch')),
      );
      assert.equal(color, player.polarity === 'white' ? '백' : '흑');
      if (player.rhythmReady) assert.match(message ?? '', /Shift/);
      if (!changes.length) continue;
      count += changes.length;
      const last = changes.at(-1)!;
      assert.equal(message?.includes('전환 성공'), last.isRhythm);
      if (last.isRhythm) assert(message?.includes('+' + last.staminaGain));
      await loops(1);
      assert.deepEqual((await state()).hums, [player.polarity + '-hum']);
    }
    assert.equal(count, name === 'saber-ignite' ? 6 : 4);
  }
  await page.keyboard.press('m');
  await page.waitForFunction(() => !window.audioProbe().active);
  console.log('반복·제동·전환·재시작·음소거', { rate, ...(await state()) });

  await page.goto(url + '?training', { waitUntil: 'networkidle' });
  await page.mouse.click(640, 360);
  await loops(1);
  await page.keyboard.press('Escape');
  await loops(0);
  await page.mouse.click(640, 360);
  await loops(1);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await loops(0);
  console.log('일시 정지·재개·포커스 상실', await state());
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
