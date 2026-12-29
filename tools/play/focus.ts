import { checkModels } from './models';
import { sceneJourney } from '../../src/app/playScenes';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

declare global {
  interface Window {
    focusProbe: () => {
      age: number;
      tick: number;
      position: number[];
      hp: number;
      action: string;
      locked: number | null;
      held: number;
      shots: number;
      attacks: number;
    };
  }
}

assert(
  process.env['EOTBIT_WINDOW'] === '1',
  '실제 창이 필요한 마지막 포커스 점검에만 EOTBIT_WINDOW=1을 지정하세요.',
);

// 실제 requestPointerLock과 rAF를 쓰는 일반 실행에서만 관찰한다. 배포 코드에는 계측을 넣지 않는다.
const server = await createServer({
  cacheDir: '.playtest/focus-vite',
  server: { host: '127.0.0.1', port: 0, open: false, hmr: false },
  plugins: [
    {
      name: 'measure-focus',
      enforce: 'pre',
      transform(code, id) {
        if (!id.endsWith('/src/app/main.ts')) return;
        return (
          code.replace(
            'world.advance(input);',
            "world.advance(input); if(world.fighter.action.kind==='ATTACK') attacks++;",
          ) +
          `
      let attacks=0;
      window.focusProbe = () => ({
        age:world.field?.clockwork?.age??-60,tick:world.tick,position:[world.x,world.z,world.yaw,world.pitch],
        hp:world.fighter.hp,action:world.fighter.action.kind,locked:world.locked?.id??null,
        shots:world.barrage.shots.count,held:input.held,attacks
      });
    `
        );
      },
    },
  ],
});
await server.listen();
const executablePath = process.env['EOTBIT_CHROMIUM'];
const browser = await chromium.launchPersistentContext('', {
  viewport: { width: 1280, height: 720 },
  headless: false,
  args: ['--mute-audio'],
  ...(executablePath ? { executablePath } : { channel: 'chrome' }),
});
try {
  const page = browser.pages()[0]!;
  await page.bringToFront();
  page.setDefaultTimeout(6000);
  await page.goto(server.resolvedUrls!.local[0] + '?training', { waitUntil: 'networkidle' });
  await checkModels(page, 'training');
  const sample = () => page.evaluate(() => window.focusProbe());
  const overlay = page.locator('#resume');
  const resume = async (button: 'left' | 'middle' | 'right') => {
    await overlay.waitFor();
    const before = await sample();
    await page.mouse.click(640, 360, { button });
    await page.waitForFunction(() => !!document.pointerLockElement);
    await overlay.waitFor({ state: 'hidden' });
    await page.waitForFunction((t) => window.focusProbe().tick > t, before.tick);
    const state = await sample();
    assert.equal(state.action, 'LOCOMOTION');
    assert.equal(state.locked, null);
    assert.equal(state.held, 0);
    assert.equal(state.attacks, 0);
    return state;
  };
  await page.evaluate(() => {
    const canvas = document.querySelector('canvas')!;
    canvas.requestPointerLock = () => Promise.reject(new Error('denied'));
  });
  await page.mouse.click(640, 360);
  await page.getByText(/잠금 실패/).waitFor();
  await page.evaluate(() =>
    Reflect.deleteProperty(document.querySelector('canvas')!, 'requestPointerLock'),
  );
  await page.bringToFront();
  await resume('left');
  for (const reason of ['unlock', 'blur', 'tab', 'hidden', 'escape']) {
    await page.keyboard.down('w');
    await page.mouse.down({ button: 'right' });
    await page.waitForFunction(() => window.focusProbe().action === 'GUARD');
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
    assert.deepEqual(restored.position, frozen.position);
    assert.equal(restored.hp, frozen.hp);
    console.log(reason, frozen.tick, restored.tick, restored.position, restored.hp);
  }
  // 잠금 전 좌표와 첫 이동을 버리고 연속 상대 이동으로 한 바퀴 이상 회전한다.
  await page.evaluate(() => {
    const canvas = document.querySelector('canvas')!;
    for (let i = 0; i < 24; i++)
      canvas.dispatchEvent(new MouseEvent('mousemove', { movementX: 90 }));
  });
  await page.waitForFunction(() => window.focusProbe().position[2]! > Math.PI * 2);
  await page.mouse.click(640, 360);
  await page.waitForFunction(() => window.focusProbe().action === 'ATTACK');
  await page.waitForFunction(() => window.focusProbe().shots > 0);
  await page.keyboard.press('Escape');
  await overlay.waitFor();
  const live = await sample();
  assert(live.shots > 0);
  await page.waitForTimeout(300);
  assert.deepEqual(await sample(), live);
  await page.evaluate(
    (raw) => {
      localStorage.setItem('eotbit.highland', raw);
      localStorage.setItem('eotbit.muted', '1');
    },
    JSON.stringify(sceneJourney('capital', 2026)),
  );
  await page.goto(server.resolvedUrls!.local[0] + '?field', { waitUntil: 'networkidle' });
  await page.bringToFront();
  await resume('left');
  await page.keyboard.down('w');
  await page.waitForFunction(() => window.focusProbe().age >= -38);
  await page.keyboard.up('w');
  await page.keyboard.press('Escape');
  await overlay.waitFor();
  const warning = await sample();
  assert(warning.age < 0 && warning.age >= -38);
  await page.waitForTimeout(510);
  assert.deepEqual(await sample(), warning);
  await resume('left');
  await page.waitForFunction(() => window.focusProbe().age >= 0);
  const wet = await sample();
  assert.equal(wet.age - warning.age, wet.tick - warning.tick);
  console.log('capital', warning.tick, warning.age, wet.tick, wet.age);
} finally {
  await browser.close();
  await server.close();
}
