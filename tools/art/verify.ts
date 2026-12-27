import assert from 'node:assert/strict';
import { copyFile, mkdir, mkdtemp } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { build, preview } from 'vite';

// 압축 파일과 Basis 디코더는 이 로컬 검증 빌드에만 복사한다.
await mkdir('.playtest', { recursive: true });
const outDir = await mkdtemp('.playtest/art-');
await build({ mode: 'art', build: { outDir }, logLevel: 'warn' });
for (const file of ['slab.glb', 'meshopt.glb', 'ktx2.glb'])
  await copyFile('.playtest/slab/' + file, outDir + '/assets/' + file);
const server = await preview({
  build: { outDir },
  preview: { host: '127.0.0.1', port: 0, open: false },
});
const executablePath = process.env['EOTBIT_CHROMIUM'];
const browser = await chromium.launch({
  headless: true,
  ...(executablePath ? { executablePath } : { channel: 'chrome' }),
});
try {
  const home = server.resolvedUrls?.local[0];
  assert(home);
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
  });
  page.setDefaultTimeout(9000);
  const errors: string[] = [];
  let fallback = 0;
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (m) => {
    if (m.text().includes('훈련장 기본 바닥')) fallback++;
  });
  for (const name of ['slab', 'meshopt', 'ktx2', 'missing', 'invalid', 'reentry']) {
    const missing = name === 'missing' || name === 'invalid';
    if (missing)
      await page.route(
        '**/assets/slab.glb',
        (route) => route.fulfill({ status: name === 'missing' ? 404 : 200, body: 'invalid' }),
        { times: 1 },
      );
    const start = fallback;
    const file = ['meshopt', 'ktx2'].includes(name) ? name : 'slab';
    const response = page.waitForResponse((r) => r.url().endsWith('/assets/' + file + '.glb'));
    console.log('확인', name);
    await page.goto(home + '?training&slab=' + file);
    assert.equal((await response).status(), name === 'missing' ? 404 : 200);
    await page.locator('#resume').waitFor();
    assert.equal(fallback - start, missing ? 1 : 0, name);

    await page.locator('canvas').click();
    await page.locator('#resume').waitFor({ state: 'hidden' });
    await page.screenshot({ path: outDir + '/' + name + '.png' });
    const result = await page.evaluate((file) => {
      const resources = performance
        .getEntriesByType('resource')
        .filter((e): e is PerformanceResourceTiming => e instanceof PerformanceResourceTiming);
      const slab = resources.find((e) => e.name.endsWith('/' + file + '.glb'))!;
      return {
        bytes: slab.decodedBodySize,
        transferMs: slab.duration,
        wasm: resources.some(
          (e) => e.name.includes('basis_transcoder') && e.name.endsWith('.wasm'),
        ),
      };
    }, file);
    assert.equal(result.wasm, name === 'ktx2');
    assert.deepEqual(errors, []);
    console.log(name, result);
  }
  console.log(outDir);
} finally {
  await browser.close();
  await server.close();
}
