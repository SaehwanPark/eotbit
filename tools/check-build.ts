import { modelFiles } from '../src/shell/visuals/modelCatalog';
import { checkModels } from './play/models';
import { checkModelRecovery } from './art/recovery';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import type { Browser } from 'playwright-core';
import { openPlayBrowser } from './play/browser';
import { preview } from 'vite';
import { z } from 'zod';
import { generateGraph, worldSeeds, generatorVersion } from '../src/domain/world/graph';
import { sceneJourney } from '../src/app/playScenes';
import { highlandJourney, shrineHeals } from '../src/domain/progression/journey';

const assets = await readdir('dist/assets', { recursive: true });
for (const file of assets.filter((file) => file.endsWith('.js'))) {
  const code = await readFile('dist/assets/' + file, 'utf8');
  assert(
    !/__EOTBIT_(PLAY|SAMPLE)__|__eotbit__\/p0|playwright|tweakpane|McpServer|eotbit\.profile\.|\b(armor|gateway|windrise)\.glb/i.test(
      code,
    ),
    '개발 도구가 배포 빌드에 포함됐습니다. ' + file,
  );
}

const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } });
let browser: Browser | undefined;
try {
  const home = server.resolvedUrls?.local[0];
  assert(home);
  browser = await openPlayBrowser();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.setDefaultTimeout(12000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' || message.text().startsWith('[model] '))
      errors.push(message.text());
  });
  page.on('response', (r) => {
    if (!r.ok() && r.status() !== 304) errors.push(r.status() + ' ' + r.url());
  });
  async function resume() {
    await page.locator('#resume').waitFor();
    await page.locator('canvas').click();
    await page.locator('#resume').waitFor({ state: 'hidden' });
  }
  const key = (code: string) => page.keyboard.press(code);
  const saved = () => page.evaluate(() => localStorage.getItem('eotbit.highland'));
  const write = (raw: string) =>
    page.evaluate((value) => localStorage.setItem('eotbit.highland', value), raw);
  const stone = page.locator('#shrine');
  const site = page.locator('#site');
  const guide = page.locator('#guide');
  const warning = page.locator('#save-status');
  const titleMenu = page.locator('#title-menu');
  const continueFromTitle = async () => {
    await titleMenu.waitFor();
    await titleMenu.locator('[data-action=continue]').click();
    await titleMenu.waitFor({ state: 'hidden' });
  };

  // 배포본에서는 개발용 주소와 시드가 저장 슬롯이나 시작 모드를 바꿀 수 없다.
  await page.goto(home + '?playtest&stress=shots&tune&seed=42', { waitUntil: 'networkidle' });
  assert(
    await page.evaluate(
      () =>
        !('__EOTBIT_PLAY__' in window) &&
        !('__EOTBIT_SAMPLE__' in window) &&
        !!document.querySelector('canvas')?.getContext('webgl2'),
    ),
  );
  await titleMenu.waitFor();
  await checkModels(page, 'windgap');
  assert.equal(await titleMenu.locator('[data-action=continue]').count(), 0);
  await titleMenu.locator('[aria-current=true][data-action=new]').waitFor();
  await page.locator('#resume').waitFor({ state: 'hidden' });
  assert.equal(await site.textContent(), '바람마루 들머리');
  await key('Enter');
  await titleMenu.waitFor({ state: 'hidden' });
  const selector = page.locator('#difficulty');
  await selector.waitFor();
  // 표준 패드의 버튼을 여러 프레임 유지해도 한 번만 이동한다.
  const pad = async (index: number) => {
    await page.evaluate(`(async()=>{
      Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[{mapping:'standard',axes:[0,0],buttons:Array.from({length:16},(_,i)=>({pressed:i===${index}}))}]});
      for(let i=0;i<5;i++)await new Promise(requestAnimationFrame);
    })()`);
  };
  await pad(13);
  await selector.locator('[aria-current=true]').filter({ hasText: '어려움' }).waitFor();
  await pad(1);
  await selector.locator('[aria-current=true]').filter({ hasText: '추천' }).waitFor();
  await key('ArrowDown');
  await pad(0);
  await page.locator('#chapter').waitFor();
  await pad(-1);
  await key('Enter');
  await page.locator('#chapter').waitFor({ state: 'hidden' });
  await resume();
  assert.equal(await page.locator('.location small').innerText(), '어려움');
  assert.deepEqual(await page.locator('.controls kbd:visible').allInnerTexts(), [
    'WASD',
    '좌클릭',
    'Tab',
    'V',
    'Space',
    '우클릭',
    'Shift',
    'I',
  ]);
  assert.equal(await page.locator('.releases kbd:visible').count(), 0);
  await key('KeyQ');
  await stone.waitFor();
  await key('KeyE');
  await selector.waitFor();
  await key('ArrowDown');
  await selector.getByText(/변경 후 완주 인정.*쉬움/).waitFor();
  await key('KeyQ');
  await selector.waitFor({ state: 'hidden' });
  assert.equal(JSON.parse((await saved())!).rating.difficulty, 'hard');
  for (const difficulty of ['쉬움', '어려움']) {
    await key('KeyE');
    await selector.waitFor();
    await key(difficulty === '쉬움' ? 'ArrowDown' : 'ArrowUp');
    await selector.getByText(/변경 후 완주 인정.*쉬움/).waitFor();
    await key('Enter');
    await selector.waitFor({ state: 'hidden' });
  }
  const fresh = await saved();
  assert(fresh);
  const record = z.record(z.string(), z.json()).parse(JSON.parse(fresh));
  assert.equal(record['seed'], 2026);
  assert.equal(record['heals'], shrineHeals);
  assert.deepEqual(record['rating'], { difficulty: 'hard', lowest: 'easy', best: null });

  await key('KeyI');
  await guide.waitFor();
  const doubleTap = guide.locator('#double-tap');
  assert(await doubleTap.isChecked());
  await doubleTap.uncheck();
  const autoHeal = guide.locator('#auto-heal');
  assert(await autoHeal.isChecked());
  await autoHeal.uncheck();
  const bgm = guide.locator('#bgm'),
    effects = guide.locator('#effects');
  const bgmMute = guide.locator('#bgm-mute'),
    effectsMute = guide.locator('#effects-mute'),
    humMute = guide.locator('#hum-mute');
  await bgm.fill('0');
  await effects.fill('35');
  assert(!(await bgmMute.isChecked()));
  assert(!(await effectsMute.isChecked()));
  assert(!(await humMute.isChecked()));
  await humMute.check();
  assert.equal(await page.evaluate(() => localStorage.getItem('eotbit.humMuted')), '1');
  await key('KeyM');
  assert(await bgmMute.isChecked());
  assert(!(await effectsMute.isChecked()));
  assert.equal(await page.locator('#bgm-state').textContent(), '배경음 켜기');
  assert.equal(await page.locator('#effects-state').textContent(), '효과음 끄기');
  await key('KeyN');
  assert(await bgmMute.isChecked());
  assert(await effectsMute.isChecked());
  assert.equal(await page.locator('#effects-state').textContent(), '효과음 켜기');
  await key('KeyM');
  assert(!(await bgmMute.isChecked()));
  assert(await effectsMute.isChecked());
  assert.equal(await page.locator('#bgm-state').textContent(), '배경음 끄기');
  assert.equal(await page.locator('#effects-state').textContent(), '효과음 켜기');
  await key('KeyT');
  await guide.locator('summary').click();
  const credits = (await readFile('dist/CREDITS.txt', 'utf8')).trim();
  assert.equal((await guide.locator('pre').innerText()).trim(), credits);
  for (const model of Object.values(modelFiles)) {
    assert(credits.includes(model), model);
    assert.deepEqual(
      await readFile('public/assets/' + model),
      await readFile('dist/assets/' + model),
    );
  }
  for (const clip of await readdir('public/saber')) {
    assert(credits.includes(clip), clip);
    assert.deepEqual(await readFile('public/saber/' + clip), await readFile('dist/saber/' + clip));
  }
  assert(!credits.includes('<!--'));
  for (const asset of await readdir('public/highland')) {
    assert(credits.includes(asset), asset);
    assert.deepEqual(
      await readFile('public/highland/' + asset),
      await readFile('dist/highland/' + asset),
    );
  }
  // 원본 목록의 주석 뒤에도 2~7장의 제작 경위와 세 음원씩이 있다.
  for (let stage = 2; stage <= 7; stage++) {
    const dir = 'episode/' + stage + '/';
    assert(credits.includes(dir + '{ridge,duel,victory}.ogg'), dir + ' 제작 정보');
    for (const track of ['ridge', 'duel', 'victory']) {
      const file = dir + track + '.ogg';
      assert.deepEqual(await readFile('public/' + file), await readFile('dist/' + file));
    }
  }
  for (const notice of await readdir('public/licenses')) {
    const license = await readFile('public/licenses/' + notice, 'utf8');
    assert.equal(await readFile('dist/licenses/' + notice, 'utf8'), license);
    assert(credits.includes(license.trim()), notice);
  }
  await key('Escape');
  await guide.waitFor({ state: 'hidden' });
  assert(await stone.isVisible());
  await resume();
  assert(await page.evaluate(() => !document.pointerLockElement));
  await key('Escape');
  await stone.waitFor({ state: 'hidden' });
  await page.locator('#resume').waitFor();
  await resume();
  await key('KeyQ');
  await stone.waitFor();
  await key('KeyQ');
  await stone.waitFor({ state: 'hidden' });
  await page.locator('#resume').waitFor();
  await key('KeyT');
  await page.waitForURL(home + '?training', { waitUntil: 'networkidle' });
  await page.locator('#resume').waitFor();
  assert.equal(await site.innerText(), '훈련장');
  await key('KeyT');
  await page.waitForURL(home + '?field', { waitUntil: 'networkidle' });
  await page.locator('#resume').waitFor();
  assert.equal(await site.innerText(), '바람마루 들머리');
  assert.equal(await saved(), fresh);
  await key('KeyI');
  await guide.waitFor();
  assert(!(await doubleTap.isChecked()));
  assert(!(await autoHeal.isChecked()));
  assert.equal(await bgm.inputValue(), '0');
  assert.equal(await effects.inputValue(), '35');
  assert(!(await bgmMute.isChecked()));
  assert(await effectsMute.isChecked());
  assert(await humMute.isChecked());
  assert.equal(await page.locator('#bgm-state').textContent(), '배경음 끄기');
  assert.equal(await page.locator('#effects-state').textContent(), '효과음 켜기');
  await humMute.uncheck();
  assert.equal(await page.evaluate(() => localStorage.getItem('eotbit.humMuted')), '0');
  await key('KeyN');
  assert(!(await effectsMute.isChecked()));
  assert.equal(await page.locator('#effects-state').textContent(), '효과음 끄기');
  await key('Escape');
  await guide.waitFor({ state: 'hidden' });

  // 훈련장과 필드를 오가도 주소의 품질만 이어지고 본편 저장은 그대로여야 한다.
  const beforeQuality = await saved();
  const canvas = page.locator('canvas');
  assert.equal(await canvas.getAttribute('data-quality'), 'high');
  await page.goto(home + '?training&quality=low', { waitUntil: 'networkidle' });
  await page.locator('#resume').waitFor();
  assert.equal(await canvas.getAttribute('data-quality'), 'low');
  await key('KeyT');
  await page.waitForURL(home + '?field&quality=low', { waitUntil: 'networkidle' });
  await page.locator('#resume').waitFor();
  assert.equal(await canvas.getAttribute('data-quality'), 'low');
  assert.equal(await saved(), beforeQuality);
  await page.goto(home, { waitUntil: 'networkidle' });
  assert.equal(await canvas.getAttribute('data-quality'), 'high');

  // 저장이 있는 상태로 새로고침하면 항상 타이틀 메뉴부터 열린다.
  await page.reload({ waitUntil: 'networkidle' });
  await titleMenu.waitFor();
  await titleMenu.locator('[aria-current=true][data-action=continue]').waitFor();
  await titleMenu.getByText(/바람마루.*어려움/).waitFor();
  await key('ArrowDown');
  await key('Enter');
  await titleMenu.getByText(/기존 저장 기록을 잃게 됩니다/).waitFor();
  await key('Escape');
  await titleMenu.locator('[aria-current=true][data-action=new]').waitFor();
  assert.equal(await saved(), fresh);
  await key('ArrowUp');
  await key('Enter');
  await titleMenu.waitFor({ state: 'hidden' });
  await resume();

  // 엔딩 정보가 없던 버전 1을 복원하고, 읽을 수 없는 기록은 덮어쓰지 않는다.
  delete record['rating'];
  delete record['clears'];
  delete record['ending'];
  delete record['corridorClaimed'];
  delete record['shortcutOpen'];
  record['generatorVersion'] = 1;
  record['saveVersion'] = 1;
  record['heals'] = 0;
  delete record['introSeen'];
  delete record['archive'];
  delete record['completions'];
  await write(JSON.stringify(record));
  await page.reload({ waitUntil: 'networkidle' });
  await continueFromTitle();
  await resume();
  await key('KeyQ');
  await stone.waitFor();
  assert(await warning.isHidden());
  assert.deepEqual(JSON.parse((await saved())!), { ...highlandJourney(2026), heals: shrineHeals });
  const base = highlandJourney(0);
  const previous = {
    ...base,
    saveVersion: 1,
    archive: undefined,
    introSeen: undefined,
    completions: undefined,
    generatorVersion: 3,
    activated: ['entrance', 'midpoint'],
    checkpoint: 'midpoint',
    bosses: { monolith: true, eclipse: false },
    shortcutOpen: true,
    kills: 21,
    corridorClaimed: true,
    build: { ...base.build, saber: 3, cores: { white: 'guardian', black: null } },
    echo: { x: 160, z: 35, amount: 307 },
  };
  await write(JSON.stringify(previous));
  await page.reload({ waitUntil: 'networkidle' });
  await continueFromTitle();
  await resume();
  assert.equal(await site.innerText(), '구름다리');
  await key('KeyQ');
  await stone.waitFor();
  const checkpoint = generateGraph(worldSeeds(0).graph).main.find((s) => s.kind === 'midpoint')!;
  assert.deepEqual(JSON.parse((await saved())!), {
    ...previous,
    saveVersion: 2,
    archive: [],
    introSeen: true,
    completions: 0,
    heals: shrineHeals,
    generatorVersion,
    echo: { x: checkpoint.x, z: checkpoint.z, amount: 307 },
  });

  // 이번 회차와 누적 기록을 구분하고 읽기만 한 원본은 보존한다.
  for (const [clears, eclipse] of [
    [0, false],
    [1, true],
    [1, false],
  ] as const) {
    const raw = JSON.stringify({
      ...highlandJourney(2026),
      saveVersion: 1,
      archive: undefined,
      introSeen: undefined,
      completions: undefined,
      clears,
      bosses: { monolith: eclipse, eclipse },
      build: { ...base.build, split: clears > 0 },
      echo: { x: 0, z: -25, amount: 123 },
    });
    await write(raw);
    for (let pass = 0; pass < 2; pass++) {
      await page.reload({ waitUntil: 'networkidle' });
      await continueFromTitle();
      await resume();
      if (!pass) assert.equal(await saved(), raw);
      await key('KeyQ');
      await stone.waitFor();
      assert.deepEqual(JSON.parse((await saved())!), {
        ...JSON.parse(raw),
        saveVersion: 2,
        archive: [],
        introSeen: true,
        completions: 0,
        heals: shrineHeals,
      });
    }
  }

  // 배포 경로는 이동을 저장한 뒤 목적지 필드를 다시 만든다.
  await write(
    JSON.stringify({
      ...highlandJourney(2026),
      bosses: { monolith: true, eclipse: true },
      ending: true,
      clears: 1,
      build: { ...base.build, split: true },
      echo: { x: 0, z: 5, amount: 333 },
    }),
  );
  await page.reload({ waitUntil: 'networkidle' });
  await continueFromTitle();
  await page.locator('#ending').waitFor();
  await key('Enter');
  await page.waitForFunction(
    () => document.querySelector('#site')?.textContent === '검은돌가 물가',
  );
  await page.locator('#chapter').waitFor();
  await key('Enter');
  await page.locator('#chapter').waitFor({ state: 'hidden' });
  await resume();
  await key('KeyQ');
  await stone.waitFor();
  await key('Tab');
  await stone.getByText('비석 이동', { exact: true }).waitFor();
  assert.equal(JSON.parse((await saved())!).echo.amount, 333);
  await key('Enter');
  await page.getByText('바람마루 들머리', { exact: true }).waitFor();
  await resume();
  await page.waitForFunction(
    () => JSON.parse(localStorage.getItem('eotbit.highland') ?? '{}').resonance === 333,
  );
  assert.equal(JSON.parse((await saved())!).echo, null);
  // 실제 새 문서로 연습장에 다녀온 후 저장 문자열과 원래 비석을 함께 검사한다.
  const complete = sceneJourney('complete', 4)!;
  await write(JSON.stringify(complete));
  await page.reload({ waitUntil: 'networkidle' });
  await continueFromTitle();
  await resume();
  await key('KeyQ');
  await stone.waitFor();
  const untouched = await saved();
  await key('KeyH');
  await stone.getByText('1 / 15').waitFor();
  await key('ArrowUp');
  await stone.getByText('15 / 15').waitFor();
  await key('Enter');
  await page.waitForFunction(() =>
    document.querySelector('#site')?.textContent?.includes('결투 연습'),
  );
  await resume();
  await page.locator('#boss-name').filter({ hasText: '첫밤' }).waitFor();
  await key('KeyQ');
  await page.waitForFunction(() => document.querySelector('#site')?.textContent === '일몰의 문');
  assert.equal(await saved(), untouched);
  await resume();
  await key('KeyQ');
  await stone.waitFor();
  await key('KeyR');
  await page.locator('#ending').waitFor();
  const atExit = await saved();
  await key('Enter');
  await page.getByText('새 회차를 시작할까요?').waitFor();
  await key('KeyQ');
  await page.getByText('저물지 않는 해', { exact: true }).waitFor();
  assert.equal(await saved(), atExit);
  await key('Enter');
  await page.getByText('새 회차를 시작할까요?').waitFor();
  await key('Enter');
  await page.waitForFunction(
    () => document.querySelector('#site')?.textContent === '바람마루 들머리',
  );
  const again = JSON.parse((await saved())!);
  assert.deepEqual(again.build, complete.build);
  assert.equal(again.seed, 4);
  assert.equal(again.stageId, 1);
  assert.equal(again.echo, null);
  assert.equal(again.completions, 1);
  assert.deepEqual(again.archive, []);
  assert.deepEqual(again.activated, ['entrance']);

  const damaged = '{"saveVersion":99}';
  await write(damaged);
  await page.reload({ waitUntil: 'networkidle' });
  await warning.waitFor();
  await titleMenu.waitFor();
  assert.equal(await titleMenu.locator('[data-action=continue]').count(), 0);
  await key('Enter');
  await titleMenu.waitFor({ state: 'hidden' });
  await selector.waitFor();
  await key('Enter');
  await page.locator('#chapter').waitFor();
  await key('Enter');
  await page.locator('#chapter').waitFor({ state: 'hidden' });
  await resume();
  await key('KeyQ');
  await stone.waitFor();
  assert.equal(await saved(), damaged);
  assert.deepEqual(errors, []);
  await checkModelRecovery(browser, home);
  console.log(
    'Chrome',
    browser.version(),
    '배포본 타이틀·회복 충전·검 험 옵션·비석·훈련장·저장 호환·결투 연습·새 회차·라이선스 확인',
  );
} finally {
  await browser?.close();
  await server.close();
}
