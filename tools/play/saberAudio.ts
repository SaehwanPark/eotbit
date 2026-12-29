import { checkModels } from './models';
import assert from 'node:assert/strict';
import { readScenario } from './scenario';
import { sendInput } from './session';
import { openPlayBrowser } from './browser';
import { createServer } from 'vite';
import { installAudioProbe } from './audioProbe';
import { saberCues } from '../../src/shell/audio/cues';

const server = await createServer({
  logLevel: 'silent',
  server: { host: '127.0.0.1', port: 0, hmr: false },
});
await server.listen();
const browser = await openPlayBrowser();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.setDefaultTimeout(6000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await installAudioProbe(page);
  const url = server.resolvedUrls!.local[0];
  const state = () => page.evaluate(() => window.audioProbe());
  const loops = (n: number) =>
    page.waitForFunction((n) => window.audioProbe().loops.length === n, n);
  const step = (n = 1) => page.evaluate((n) => window.__EOTBIT_PLAY__!.advance(n).player, n);
  await page.goto(url + '?playtest&training&seed=2026', { waitUntil: 'networkidle' });
  await checkModels(page, 'training');
  await page.waitForFunction(() => !!window.__EOTBIT_PLAY__);
  await page.keyboard.press('n');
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
    ['공중', ['plungeDraw', 'swing']],
    ['착지로 거둠', ['plungeDraw', 'plungeFold']],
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
    const aerial = kind === '공중' || kind === '착지로 거둠';
    if (aerial) await page.keyboard.press('Space');
    if (kind === '착지로 거둠') await step(37);
    const start = (await state()).starts.length;
    await page.mouse.click(640, 360);
    await step(11);
    assert.deepEqual((await state()).starts.slice(start), expected, kind);
    if (aerial) continue;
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
      assert.equal(message?.includes('Shift'), player.rhythmCueReady);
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
  await page.keyboard.press('n');
  await page.waitForFunction(() => !window.audioProbe().active);
  const { starts, ...stopped } = await state();
  console.log('반복·제동·전환·재시작·음소거', {
    rate,
    counts: Object.fromEntries(
      Object.keys(saberCues).map((name) => [name, starts.filter((s) => s === name).length]),
    ),
    ...stopped,
  });

  await page.goto(url + '?training', { waitUntil: 'networkidle' });
  await page.mouse.click(640, 360);
  await loops(1);
  await page.keyboard.press('Escape');
  await loops(0);
  await page.mouse.click(640, 360);
  await loops(1);
  await page.keyboard.press('KeyI');
  await page.locator('#guide').waitFor();
  await page.locator('#hum-mute').check();
  await page.keyboard.press('Escape');
  await page.mouse.click(640, 360);
  await page.waitForTimeout(100);
  await loops(0);
  await page.keyboard.press('KeyI');
  await page.locator('#guide').waitFor();
  await page.locator('#hum-mute').uncheck();
  await page.keyboard.press('Escape');
  await page.mouse.click(640, 360);
  await loops(1);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await loops(0);
  console.log('일시 정지·재개·검 험 끄기·포커스 상실', await state());
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
