import { checkModels } from './models';
import type { Page } from 'playwright-core';
import { z } from 'zod';

export const quality = z.enum(['high', 'low']).parse(process.env['EOTBIT_QUALITY'] ?? 'high');
export const qualityQuery = quality === 'low' ? '&quality=low' : '';
const height = z.enum(['720', '1080']).parse(process.env['EOTBIT_HEIGHT'] ?? '1080');
export const viewport =
  height === '720' ? { width: 1280, height: 720 } : { width: 1920, height: 1080 };

export async function displaySample(page: Page) {
  const assets = await checkModels(page);
  await page.waitForFunction(() => (window.__EOTBIT_SAMPLE__?.frames ?? 0) > 0);
  const display = await page.evaluate(async (expected) => {
    const canvas = document.querySelector('canvas')!;
    if (canvas.dataset['quality'] !== expected) throw Error('품질 설정 불일치');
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
      quality: expected,
      viewport: innerWidth + '×' + innerHeight,
      buffer: canvas.width + '×' + canvas.height,
      dpr: devicePixelRatio,
      readyMs: Math.round(readyMs),
      rafHz: Math.round(1000 / intervals[30]!),
    };
  }, quality);
  return { ...display, assets };
}
