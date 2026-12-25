import type { Page } from 'playwright-core';
import { z } from 'zod';

const height = z.enum(['720', '1080']).parse(process.env['EOTBIT_HEIGHT'] ?? '720');
export const viewport =
  height === '720' ? { width: 1280, height: 720 } : { width: 1920, height: 1080 };

export async function displaySample(page: Page) {
  await page.waitForFunction(() => (window.__EOTBIT_SAMPLE__?.frames ?? 0) > 0);
  return page.evaluate(async () => {
    const canvas = document.querySelector('canvas')!;
    const readyMs = performance.now();
    const intervals = [];
    let last = await new Promise<number>((done) => requestAnimationFrame(done));
    for (let i = 0; i < 60; i++) {
      const next = await new Promise<number>((done) => requestAnimationFrame(done));
      intervals.push(next - last);
      last = next;
    }
    intervals.sort((a, b) => a - b);
    return {
      viewport: innerWidth + '×' + innerHeight,
      buffer: canvas.width + '×' + canvas.height,
      dpr: devicePixelRatio,
      readyMs: Math.round(readyMs),
      rafHz: Math.round(1000 / intervals[30]!),
    };
  });
}
