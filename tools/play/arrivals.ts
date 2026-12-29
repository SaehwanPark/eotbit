import { checkModels } from './models';
import assert from 'node:assert/strict';
import { appendFile, mkdir } from 'node:fs/promises';
import type { Page } from 'playwright-core';
import { sceneJourney } from '../../src/app/playScenes';
import { locations } from '../../src/domain/progression/chapters';
import { newJourney } from '../../src/domain/progression/journey';
import { duels } from '../../src/domain/progression/practice';

const seed = 2026;
function entrance(chapter: number) {
  if (chapter === 1) return { ...newJourney(seed), introSeen: true };
  const previous = sceneJourney('retry-' + chapter, seed)!;
  return {
    ...newJourney(seed),
    stageId: previous.stageId,
    archive: previous.archive,
    clears: 1,
    introSeen: true,
  };
}

// 탐색 직후 1회와 같은 문서에서 이어지는 전투 프레임은 구분한다.
function sample(page: Page, frames: number, active: boolean) {
  return page.evaluate(
    async ({ frames, active }) => {
      const canvas = document.querySelector('canvas')!;
      const first = await new Promise<number>((done) => requestAnimationFrame(done));
      let last = first;
      const times: number[] = [];
      for (let i = 0; i < frames; i++) {
        const now = await new Promise<number>((done) => requestAnimationFrame(done));
        if (document.hidden || (active && document.pointerLockElement !== canvas))
          throw Error('입력 잠금 또는 표시 중단');
        times.push(now - last);
        last = now;
      }
      const sorted = [...times].sort((a, b) => a - b);
      return {
        frames,
        fps: (1000 * frames) / (last - first),
        p95: sorted[Math.ceil(frames * 0.95) - 1]!,
        over25: times.filter((t) => t > 25).length,
        maxMs: sorted.at(-1)!,
      };
    },
    { frames, active },
  );
}

async function navigation(page: Page) {
  await checkModels(page);
  return page.evaluate(() => {
    const assets = [
      ...performance.getEntriesByType('navigation'),
      ...performance.getEntriesByType('resource'),
    ].filter(
      (e): e is PerformanceResourceTiming =>
        e instanceof PerformanceResourceTiming && e.name.startsWith(location.origin + '/'),
    );
    const canvas = document.querySelector('canvas')!;
    const gl = canvas.getContext('webgl2')!;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : 'unknown';
    if ('__EOTBIT_PLAY__' in window || '__EOTBIT_SAMPLE__' in window || gl.isContextLost())
      throw Error('배포 렌더러를 확인할 수 없습니다.');
    return {
      gpu,
      quality: canvas.dataset['quality'],
      buffer: canvas.width + '×' + canvas.height,
      dpr: devicePixelRatio,
      requests: assets.length,
      lastByteMs: Math.round(Math.max(...assets.map((a) => a.responseEnd))),
      models: assets.filter((e) => e.name.endsWith('.glb')).length,
      transferred: assets.reduce((sum, e) => sum + e.transferSize, 0),
      bodyBytes: assets.reduce((sum, e) => sum + e.encodedBodySize, 0),
      cached: assets.filter((e) => e.transferSize === 0).length,
    };
  });
}

export type ArrivalPlan = {
  origin: string;
  out: string;
  frames: number;
  rounds: number;
  quality: 'high' | 'low';
  cases: readonly string[];
  windowed: boolean;
  emulate?: boolean;
};

// 이 함수에 전달하는 페이지는 테스트 전용 컨텍스트와 일회용 로컬 서버만 사용한다.
export async function arrivals(
  page: Page,
  { origin, out, frames, rounds, quality, cases, windowed, emulate = false }: ArrivalPlan,
) {
  assert(new URL(origin).hostname === '127.0.0.1');
  await mkdir(out, { recursive: true });
  const failures: string[] = [];
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  const heap = async () => (await cdp.send('Runtime.getHeapUsage')).usedSize;
  page.on('pageerror', (e) => failures.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().startsWith('[model]')) {
      const { url } = m.location();
      failures.push([url, m.text()].filter(Boolean).join(' ').slice(0, 400));
    }
  });
  page.on('response', (res) => {
    if (!res.ok() && res.status() !== 304) failures.push(res.status() + ' ' + res.url());
  });
  page.setDefaultTimeout(15000);
  const viewport = page.viewportSize();
  const chrome = page.context().browser()!.version();
  for (let round = 1; round <= rounds; round++)
    for (const name of cases) {
      const duel = name.startsWith('duel');
      const index = Number(name.replace(/\D/g, ''));
      const raw = JSON.stringify(duel ? sceneJourney('complete', seed) : entrance(index));
      try {
        // 첫 표본은 해당 페이지의 HTTP 캐시를 거치지 않는다. 다음 회차는 캐시를 허용하고
        // 실제 재사용 건수를 센다. 사용자의 브라우저 캐시는 비우지 않는다.
        const bypass = round === 1;
        await cdp.send('Network.setCacheDisabled', { cacheDisabled: bypass });
        // 결투 해시만 바뀌어도 새 문서에서 시작한다. 텍스트 페이지는 Chrome이
        // /favicon.ico를 별도로 요청하므로 빈 탭을 거쳐 게임을 직접 연다.
        await page.goto('about:blank');
        const setup = await page.addInitScript(
          ({ value, site }) => {
            if (window !== window.top || location.origin !== site) return;
            sessionStorage.clear();
            localStorage.clear();
            localStorage.setItem('eotbit.highland', value);
            localStorage.setItem('eotbit.bgmMuted', '1');
            localStorage.setItem('eotbit.effectsMuted', '1');
          },
          { value: raw, site: new URL(origin).origin },
        );
        try {
          await page.goto(origin + '?quality=' + quality + (duel ? '#duel-' + (index - 1) : ''), {
            waitUntil: 'domcontentloaded',
          });
        } finally {
          // Q로 복귀할 때 저장이 덮어씌워지는 버그를 가리지 않는다.
          await setup.dispose();
        }
        const resume = page.locator('#resume');
        if (!duel) await page.locator('#title-menu [data-action=continue]').click();
        await resume.waitFor();
        const readyMs = await page.evaluate(() => Math.round(performance.now()));
        const paused = await heap();
        const opening = await navigation(page);
        const idle = await sample(page, 60, false);
        await page.locator('canvas').click();
        await resume.waitFor({ state: 'hidden' });
        await page.waitForFunction(
          () => document.pointerLockElement === document.querySelector('canvas'),
        );
        const start = await sample(page, 60, true);
        const site = await page.locator('#site').innerText();
        if (duel) {
          assert.match(site, /결투 연습/);
          const label = duels[index - 1]!.name.split(' · ').at(-1)!;
          await page.locator('#boss-name').filter({ hasText: label }).waitFor();
        } else {
          assert.equal(site, index === 1 ? '바람마루 들머리' : locations[index]![0]);
        }
        const early = await heap();
        const play = await sample(page, frames, true);
        const end = await heap();
        const assets = await navigation(page);
        assert.equal(assets.quality, quality);
        assert.equal(assets.dpr, 1);
        if (viewport) assert.equal(assets.buffer, viewport.width + '×' + viewport.height);
        if (round === 1) await page.screenshot({ path: out + '/' + name + '.jpg', quality: 88 });
        if (duel) {
          await page.keyboard.press('KeyQ');
          await page.waitForFunction(
            () => document.querySelector('#site')?.textContent === '일몰의 문',
          );
          await resume.waitFor();
          assert.equal(await page.evaluate(() => localStorage.getItem('eotbit.highland')), raw);
        }
        // 수집 정지 시간은 시작/전투 구간에 포함하지 않는다. 결투는 복귀한 문서에서 잰다.
        await cdp.send('HeapProfiler.collectGarbage');
        const retained = await heap();
        const dom = await cdp.send('Memory.getDOMCounters');
        assert.deepEqual(failures, []);
        const item = {
          name,
          round,
          seed,
          chrome,
          windowed,
          emulate,
          site,
          bypass,
          readyMs,
          openingBytes: opening.transferred,
          openingRequests: opening.requests,
          paused,
          early,
          end,
          retained,
          dom,
          idle,
          start,
          play,
          ...assets,
        };
        await appendFile(out + '/results.jsonl', JSON.stringify(item) + '\n');
        console.log(JSON.stringify(item));
      } catch (error) {
        console.error(
          failures,
          await page.evaluate(() => document.body.innerText.slice(0, 300)).catch(() => null),
        );
        await page.screenshot({ path: out + '/failure.jpg' }).catch(() => {});
        throw error;
      }
    }
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: false });
  await cdp.detach();
}
