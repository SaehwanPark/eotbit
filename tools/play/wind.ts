import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { quality } from './display';
import { readPixels } from './pixels';
import { readScenario } from './scenario';
import { PlaySession } from './session';

const game = new PlaySession();
const { seed, mode, scene, steps } = await readScenario('tools/play/scenarios/wind-stop.json');
await mkdir('.playtest', { recursive: true });
const folder = await mkdtemp('.playtest/wind-');

// 구름이나 전 화면 밝기 변화만으로 풀이 흔들린다고 판단하지 않도록 고정 바닥도 함께 잰다.
async function green(png: Buffer, x: number, y: number, width: number, height: number) {
  const pixel = await readPixels(game.page, png, x, y, width, height);
  return Array.from({ length: width * height }, (_, k) =>
    pixel(x + (k % width), y + Math.floor(k / width), 1),
  );
}

function changes(images: number[][]) {
  assert.equal(images.length, 4);
  return images.slice(1).map((image, i) => {
    const changed = image.filter((g, k) => Math.abs(g - images[i]![k]!) > 12).length;
    return +((100 * changed) / image.length).toFixed(2);
  });
}

try {
  const grass: number[][] = [],
    road: number[][] = [];
  await game.start(seed, mode, scene);
  for (const step of steps) {
    if (step.input) await game.input(step.input);
    const state = await game.observe(step.ticks);
    assert('player' in state);
    if (step.expect) assert.partialDeepStrictEqual(state, step.expect);
    if (state.tick < 298 || state.tick > 394) continue;
    const png = await game.page.screenshot({ path: folder + '/' + state.tick + '.png' });
    assert(Math.hypot(state.player.x - 4.25, state.player.z + 13) < 1e-5);
    if (state.tick > 388) continue;
    assert.equal(state.camera.yaw, 0);
    assert.equal(state.camera.pitch, 0.278);
    grass.push(await green(png, 320, 408, 130, 192));
    road.push(await green(png, 110, 410, 110, 100));
  }
  const moving = changes(grass),
    still = changes(road);
  console.log({ folder, quality, moving, still });
  assert(Math.min(...moving) > Math.max(...still), '풀과 길의 움직임을 구분할 수 없습니다.');
  const { support, ...gate } = await game.page.evaluate(async (url) => {
    const { gateClearance }: typeof import('../art/gate') = await import(url);
    return gateClearance();
  }, '/tools/art/gate.ts');
  await writeFile(folder + '/support.json', JSON.stringify(support));
  console.log(gate);
} finally {
  await game.stop();
}
