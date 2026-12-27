import assert from 'node:assert/strict';
import type { Browser } from 'playwright-core';
import { highlandJourney } from '../../src/domain/progression/journey';

// 배포 문서에서 누락·파싱 실패를 각각 한 번만 주입한다. 다음 로드에서 정상 모델로 돌아와야 한다.
export async function checkModelRecovery(browser: Browser, home: string) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors: string[] = [];
  const warnings: string[] = [];
  const loads: string[] = [];
  page.on('response', (r) => {
    const name = new URL(r.url()).pathname;
    if (name.endsWith('.glb')) loads.push(name + ' ' + r.status());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (msg) => {
    if (msg.text().startsWith('[model] ')) warnings.push(msg.text());
    if (msg.type() === 'error' && msg.text().includes('WebGLProgram')) errors.push(msg.text());
  });
  page.setDefaultTimeout(12000);
  try {
    for (const [query, file, selector] of [
      ['field', 'gateway.glb', '#title-menu'],
      ['training', 'slab.glb', '#resume'],
      ['training', 'drone.glb', '#resume'],
      ['field', 'drone.glb', '#title-menu'],
      ['training', 'windward.glb', '#resume'],
      ['field', 'windward.glb', '#title-menu'],
    ] as const) {
      const target = '/assets/' + file;
      for (const test of ['missing', 'invalid', 'recovery']) {
        warnings.length = loads.length = 0;
        const status = test === 'missing' ? 404 : 200;
        if (test !== 'recovery')
          await page.route('**' + target, (route) => route.fulfill({ status, body: 'invalid' }), {
            times: 1,
          });
        await page.goto(home + '?' + query);
        await page.locator(selector).waitFor();
        await page.waitForFunction(() => !!document.querySelector('canvas')?.getContext('webgl2'));
        assert.deepEqual(
          loads.filter((s) => s.startsWith(target + ' ')),
          [target + ' ' + status],
        );
        assert.deepEqual(
          warnings.map((s) => s.split(' ')[1]),
          test === 'recovery' ? [] : [file],
        );
        assert(
          !loads.some((s) =>
            s.startsWith('/assets/' + (query === 'field' ? 'slab' : 'gateway') + '.glb '),
          ),
        );
        const expected = query === 'field' ? 'gateway.glb' : 'slab.glb';
        for (const name of [expected, 'drone.glb', 'windward.glb']) {
          if (name !== file)
            assert.deepEqual(
              loads.filter((s) => s.startsWith('/assets/' + name + ' ')),
              ['/assets/' + name + ' 200'],
            );
        }
        assert.deepEqual(errors, []);
      }
    }
    const previous = JSON.stringify(highlandJourney(4));
    await page.evaluate((raw) => localStorage.setItem('eotbit.highland', raw), previous);
    loads.length = 0;
    await page.goto(home);
    await page.locator('#title-menu [data-action=continue]').waitFor();
    assert(!loads.some((s) => s.startsWith('/assets/gateway.glb ')));
    assert.equal(await page.evaluate(() => localStorage.getItem('eotbit.highland')), previous);
    assert.deepEqual(errors, []);
    console.log('GLB 누락·손상·복구, 훈련장·평원·기존 등반 저장별 로드 확인');
  } finally {
    await page.close();
  }
}
