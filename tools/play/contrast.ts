import assert from 'node:assert/strict';
import { mkdir, mkdtemp } from 'node:fs/promises';
import { quality } from './display';
import { readScenario } from './scenario';
import { PlaySession } from './session';

// 화면상의 위치는 이 두 시드·시점·해상도에만 유효하다. 실제 피격 폭과는 무관하다.
const game = new PlaySession();
await mkdir('.playtest', { recursive: true });
const folder = await mkdtemp('.playtest/contrast-');

async function inspect(scene: 'ridge-light' | 'saber-barrage', cloud = 0) {
  const { seed, mode, steps } = await readScenario(`tools/play/scenarios/${scene}.json`);
  assert.equal(seed, 2026);
  await game.start(seed, mode);
  for (const step of steps) {
    if (step.input) await game.input(step.input);
    const state = await game.observe(step.ticks, false, cloud);
    if (step.expect) assert.partialDeepStrictEqual(state, step.expect);
    if (!step.capture) continue;
    assert.equal(state.tick, scene === 'ridge-light' ? 460 : 108);
    const png = await game.page.screenshot({ path: folder + '/' + scene + '-' + cloud + '.png' });
    // CSS·후처리·톤 매핑이 모두 적용된 실제 PNG에서 읽는다.
    const top = scene === 'ridge-light' ? 418 : 235;
    const rgba = await game.page.evaluate(
      async ({ src, top }) => {
        const image = new Image();
        image.src = src;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = image.width;
        canvas.height = image.height;
        if (canvas.width !== 1280 || canvas.height !== 720) throw Error('1280×720 전용 표본');
        const context = canvas.getContext('2d')!;
        context.drawImage(image, 0, 0);
        return Array.from(context.getImageData(420, top, 350, 40).data);
      },
      { src: 'data:image/png;base64,' + png.toString('base64'), top },
    );
    const channel = (x: number, y: number, c: number) => rgba[4 * (x - 420 + (y - top) * 350) + c]!;
    const luma = (x: number, y: number) =>
      Math.round(0.2126 * channel(x, y, 0) + 0.7152 * channel(x, y, 1) + 0.0722 * channel(x, y, 2));
    if (scene === 'ridge-light') {
      const range = [418, 430, 442, 454].map((y) => {
        const row = Array.from({ length: 130 }, (_, i) => luma(420 + i, y));
        return Math.max(...row) - Math.min(...row);
      });
      return { range };
    }
    // 중앙 백탄 두 발 사이에서 각 열의 가장 긴 비발광 구간을 찾는다.
    const spans = Array.from({ length: 14 }, (_, i) => {
      let longest = 0,
        span = 0;
      for (let y = 235; y <= 267; y++) {
        span = channel(588 + i, y, 1) < 205 || channel(588 + i, y, 2) < 218 ? span + 1 : 0;
        longest = Math.max(longest, span);
      }
      return longest;
    });
    return {
      gap: Math.min(...spans),
      black: [488, 676].map((x) => luma(x, 273)),
      white: [424, 762].map((x) => luma(x, 260)),
    };
  }
  throw Error('관찰할 프레임이 없습니다.');
}

try {
  const barrage = await inspect('saber-barrage');
  const lit = await inspect('ridge-light');
  const shade = await inspect('ridge-light', 900);
  console.log({ folder, quality, barrage, lit, shade });
  assert(barrage.gap && barrage.black && barrage.white);
  assert(Math.max(...barrage.black) < Math.min(...barrage.white));
} finally {
  await game.stop();
}
