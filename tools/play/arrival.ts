import assert from 'node:assert/strict';
import { mkdir, mkdtemp } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { preview } from 'vite';
import { z } from 'zod';
import { quality, viewport } from './display';
import { arrivals } from './arrivals';
const rounds = z.coerce
  .number()
  .int()
  .min(1)
  .max(10)
  .parse(process.env['ROUNDS'] ?? 1);
const frames = z.coerce
  .number()
  .int()
  .min(60)
  .max(3600)
  .parse(process.env['FRAMES'] ?? 180);
const windowed = process.argv.includes('--window');
const emulate = process.argv.includes('--emulate-lock');
assert(!(windowed && emulate), '입력 잠금 모의는 창 성능 검사에 쓸 수 없습니다.');
const cases = z
  .array(z.string().regex(/^(stage[1-7]|duel([1-9]|1[0-5]))$/))
  .parse(process.argv.slice(2).filter((a) => a !== '--window' && a !== '--emulate-lock'));
if (!cases.length) {
  for (let n = 1; n <= 7; n++) cases.push('stage' + n);
  for (let n = 1; n <= 15; n++) cases.push('duel' + n);
}
await mkdir('.playtest', { recursive: true });
const out = await mkdtemp('.playtest/release-');
console.log(out, quality, viewport, windowed ? '창 모드' : '동작 확인 전용', frames);
const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } });
try {
  const executablePath = process.env['EOTBIT_CHROMIUM'];
  const browser = await chromium.launch({
    headless: !windowed,
    ...(executablePath
      ? { executablePath }
      : windowed
        ? { channel: 'chrome' }
        : { args: ['--enable-gpu'] }),
  });
  try {
    const origin = server.resolvedUrls?.local[0];
    assert(origin);
    const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
    // macOS의 Playwright 헤드리스 셸이 포인터 잠금을 거부할 때 화면 이동만 재현한다.
    if (emulate)
      await page.addInitScript(() => {
        const pointer: { locked: HTMLCanvasElement | null } = { locked: null };
        Object.defineProperty(document, 'pointerLockElement', {
          get() {
            return pointer.locked;
          },
        });
        Object.assign(HTMLCanvasElement.prototype, {
          async requestPointerLock(this: HTMLCanvasElement) {
            if (!this.isConnected || document.hidden || !document.hasFocus())
              throw Error('입력 비활성');
            pointer.locked = this;
            setTimeout(() => document.dispatchEvent(new Event('pointerlockchange')), 0);
          },
        });
        Object.assign(document, {
          exitPointerLock() {
            if (!pointer.locked) return;
            pointer.locked = null;
            setTimeout(() => document.dispatchEvent(new Event('pointerlockchange')), 0);
          },
        });
      });
    await arrivals(page, { origin, out, frames, rounds, quality, cases, windowed, emulate });
  } finally {
    await browser.close();
  }
} finally {
  await server.close();
}
