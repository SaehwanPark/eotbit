import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

// 실제 requestPointerLock과 rAF를 쓰는 일반 실행에서만 관찰한다. 배포 코드에는 계측을 넣지 않는다.
const server = await createServer({
  cacheDir: '.playtest/focus-vite',
  server: { host: '127.0.0.1', port: 0, open: false },
  plugins: [
    {
      name: 'measure-focus',
      enforce: 'pre',
      transform(code, id) {
        if (!id.endsWith('/src/app/main.ts')) return;
        return (
          code +
          `
      window.sample = () => JSON.stringify([world.tick,world.x,world.z,world.yaw,world.pitch,world.fighter.hp,world.fighter.action.kind,world.locked?.id,world.barrage.shots.count,input.held]);
    `
        );
      },
    },
  ],
});
await server.listen();
const executablePath = process.env['EOTBIT_CHROMIUM'];
const browser = await chromium.launchPersistentContext('', {
  viewport: { width: 1100, height: 720 },
  headless: false,
  ...(executablePath ? { executablePath } : { channel: 'chrome' }),
});
try {
  const page = browser.pages()[0]!;
  await page.bringToFront();
  page.setDefaultTimeout(6000);
  await page.goto(server.resolvedUrls!.local[0] + '?training', { waitUntil: 'networkidle' });
  const sample = async () =>
    page.evaluate(() => JSON.parse(Reflect.get(window, 'sample')()) as (number | string | null)[]);
  const overlay = page.locator('#resume');
  const resume = async (button: 'left' | 'middle' | 'right') => {
    await overlay.waitFor();
    await page.mouse.click(550, 360, { button });
    await page.waitForFunction(() => !!document.pointerLockElement);
    await overlay.waitFor({ state: 'hidden' });
    await page.waitForFunction(
      () => JSON.parse(Reflect.get(window, 'sample')())[6] === 'LOCOMOTION',
    );
    const state = await sample();
    assert.equal(state[7], null);
    assert.equal(state[9], 0);
    return state;
  };
  await page.evaluate(() => {
    const canvas = document.querySelector('canvas')!;
    canvas.requestPointerLock = () => Promise.reject(new Error('denied'));
  });
  await page.mouse.click(550, 360);
  await page.getByText(/잠금 실패/).waitFor();
  await page.evaluate(() =>
    Reflect.deleteProperty(document.querySelector('canvas')!, 'requestPointerLock'),
  );
  await page.bringToFront();
  await resume('left');
  for (const reason of ['unlock', 'blur', 'tab', 'hidden', 'escape']) {
    await page.keyboard.down('w');
    await page.mouse.down({ button: 'right' });
    await page.waitForFunction(() => JSON.parse(Reflect.get(window, 'sample')())[6] === 'GUARD');
    if (reason === 'tab') {
      const other = await page.context().newPage();
      await other.bringToFront();
      await page.bringToFront();
      await other.close();
    } else if (reason === 'hidden') {
      // Playwright는 백그라운드 탭도 포커스된 것처럼 유지한다.
      await page.evaluate(() => {
        Object.defineProperty(document, 'hidden', { configurable: true, value: true });
        document.dispatchEvent(new Event('visibilitychange'));
        Reflect.deleteProperty(document, 'hidden');
      });
    } else if (reason === 'escape') await page.keyboard.press('Escape');
    else if (reason === 'blur') await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    else await page.evaluate(() => document.exitPointerLock());
    await overlay.waitFor();
    await page.waitForFunction(() => !document.pointerLockElement);
    await page.mouse.up({ button: 'right' });
    await page.keyboard.up('w');
    const frozen = await sample();
    await page.mouse.move(35, 40);
    await page.waitForTimeout(320);
    assert.deepEqual(await sample(), frozen);
    const restored = await resume(
      reason === 'tab' ? 'middle' : reason === 'blur' ? 'right' : 'left',
    );
    assert.deepEqual(restored.slice(1, 6), frozen.slice(1, 6));
    console.log(reason, frozen, restored);
  }
  await page.mouse.click(550, 360);
  await page.waitForFunction(() => JSON.parse(Reflect.get(window, 'sample')())[6] === 'ATTACK');
} finally {
  await browser.close();
  await server.close();
}
