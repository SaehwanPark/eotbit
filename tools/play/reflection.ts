import assert from 'node:assert/strict';
import { quality } from './display';
import { readPixels } from './pixels';
import { readScenario } from './scenario';
import { PlaySession } from './session';

const game = new PlaySession();
type Projection = { x: number; y: number };
type Sample = [tick: number, slot: number, color: 'black' | 'white'];

async function inspect(source: string, samples: Sample[]) {
  const { mode, seed, scene, initialSave, steps } = await readScenario(source);
  await game.start(seed, mode, scene, JSON.stringify(initialSave));
  let tick = 0;
  for (const step of steps) {
    if (step.input) await game.input(step.input);
    const end = tick + step.ticks;
    const targets = [...new Set(samples.map(([t]) => t).filter((t) => t > tick && t <= end))];
    for (const at of targets) {
      await game.observe(at - tick);
      tick = at;
      const pose = await game.page.evaluate(() => window.__EOTBIT_PLAY__!.inspect());
      assert.equal(pose.tick, at);
      const png = await game.page.screenshot();
      // 밝은 검이나 막기 막이 탄과 겹치지 않는 판독 지점만 쓴다.
      async function patch(screen: Projection, rx: number, ry: number) {
        const x = Math.round(screen.x),
          y = Math.round(screen.y);
        const channel = await readPixels(game.page, png, x - rx, y - ry, 2 * rx + 1, 2 * ry + 1);
        const light: number[] = [];
        for (let j = y - ry; j <= y + ry; j++)
          for (let i = x - rx; i <= x + rx; i++)
            light.push(
              0.2126 * channel(i, j, 0) + 0.7152 * channel(i, j, 1) + 0.0722 * channel(i, j, 2),
            );
        light.sort((a, b) => a - b);
        const percentile = (n: number) => Math.round(light[Math.floor(n * light.length)]!);
        return { x, y, p05: percentile(0.05), p50: percentile(0.5), p95: percentile(0.95) };
      }
      for (const [, index, color] of samples.filter(([t]) => t === tick)) {
        const shot = pose.shots[index]!;
        assert.equal(shot.black, color === 'black');
        const core = await patch(shot.center, 3, 3);
        assert(shot.ground, '탄 아래에 투영할 바닥이 없습니다.');
        const floor = await patch(shot.ground, 14, 6);
        console.log(
          JSON.stringify({
            source,
            tick,
            index,
            color,
            quality,
            lights: pose.lights,
            pointLights: pose.pointLights,
            core,
            floor,
          }),
        );
        assert(pose.pointLights <= 2 && pose.lights <= 4);
        assert(core.y < floor.y);
        if (shot.black) assert(core.p50 < floor.p50, '흑탄과 바닥의 밝기 대조 확인 필요');
        else assert(core.p50 > floor.p95, '백탄과 바닥의 밝기 대조 확인 필요');
      }
      if (at === samples.at(-1)![0]) return;
    }
    if (end > tick) await game.observe(end - tick, true);
    tick = end;
  }
  throw Error('대본이 측정 구간보다 짧습니다.');
}
async function blade(source: 'wet-field' | 'wet-court') {
  const { mode, seed, scene, steps } = await readScenario(source);
  await game.start(seed, mode, scene);
  const redMinusBlue = new Map<number, number>();
  for (const step of steps) {
    if (step.input) await game.input(step.input);
    const state = await game.observe(step.ticks);
    if (step.expect) assert.partialDeepStrictEqual(state, step.expect);
    const pose = await game.page.evaluate(() => window.__EOTBIT_PLAY__!.inspect());
    const { blade, tick } = pose;
    assert(pose.pointLights <= 2 && pose.lights <= 4);
    const expected = tick === 17 || tick === 61 ? 0.16 : tick === 19 ? 0.58 : 1;
    assert(Math.abs(blade.length - expected) < 1e-5, '점화 길이 ' + tick);
    assert(blade.sample.ground, '검 아래에 투영할 바닥이 없습니다.');
    const x = Math.round(blade.sample.ground.x),
      y = Math.round(blade.sample.ground.y);
    const png = await game.page.screenshot();
    const w = 31,
      h = 11;
    const rgb = await readPixels(game.page, png, x - 15, y - 5, w, h);
    const mean = [0, 0, 0];
    for (let j = y - 5; j <= y + 5; j++)
      for (let i = x - 15; i <= x + 15; i++)
        for (let k = 0; k < 3; k++) mean[k] = mean[k]! + rgb(i, j, k) / (w * h);
    redMinusBlue.set(tick, mean[0]! - mean[2]!);
    console.log(
      JSON.stringify({
        source,
        tick,
        white: blade.white,
        length: +blade.length.toFixed(3),
        x,
        y,
        mean: mean.map((v) => +v.toFixed(2)),
        lights: pose.lights,
        pointLights: pose.pointLights,
        quality,
      }),
    );
  }
  // 같은 바닥 위에서 흑검 쪽이 더 붉어져야 한다. 전환 전후 대조군의 최대 오차는 0.12다.
  for (const [white, black] of [
    [16, 33],
    [80, 60],
  ] as const) {
    const w = redMinusBlue.get(white),
      b = redMinusBlue.get(black);
    assert(
      w !== undefined && b !== undefined && b - w > 1,
      source + ' 검 전환 뒤 반사색 확인 필요',
    );
  }
}

try {
  await blade('wet-court');
  await blade('wet-field');
  await inspect('tools/play/scenarios/defense.json', [
    [110, 3, 'black'],
    [110, 4, 'white'],
    [118, 3, 'black'],
    [118, 4, 'white'],
    [192, 4, 'black'],
  ]);
  await inspect('episode-1-2026', [[582, 0, 'white']]);
  await inspect('episode-1-2026-side', [
    [2510, 0, 'black'],
    [2515, 0, 'black'],
    [2520, 0, 'black'],
  ]);
} finally {
  await game.stop();
}
