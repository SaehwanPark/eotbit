import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import type { Browser } from 'playwright-core';
import { modelFiles } from '../../src/shell/visuals/modelCatalog';
import { checkModels } from '../play/models';

// A valid, different model under a valid filename must fail before scene entry too.
export async function checkModelRecovery(browser: Browser, home: string) {
  const page = await browser.newPage({
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 1,
  });
  const target = '**/assets/' + modelFiles.marker;
  const other = await readFile('public/assets/' + modelFiles.drone);
  const warnings: string[] = [];
  page.on('console', (message) => {
    if (message.text().includes('[model]')) warnings.push(message.text());
  });
  try {
    for (const status of [404, 200]) {
      await page.route(
        target,
        (route) => route.fulfill({ status, body: status === 404 ? '' : other }),
        { times: 1 },
      );
      await page.goto(home);
      await page.locator('#load-retry').waitFor();
      assert.match(await page.locator('#load-message').innerText(), /모델/);
      assert.equal(await page.locator('canvas').getAttribute('data-models'), null);
      assert.equal(await page.locator('#title-menu').count(), 0);
      assert(warnings.some((s) => s.includes(modelFiles.marker)));
      warnings.length = 0;
    }
    await page.locator('#load-retry').click();
    await page.locator('#title-menu').waitFor();
    await checkModels(page, 'windgap');
    assert.deepEqual(warnings, []);
    console.log('누락·다른 모델 차단과 정상 재시도 확인');
  } finally {
    await page.close();
  }
}
