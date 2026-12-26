import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { quality } from './display';
import { readScenario } from './scenario';
import { PlaySession } from './session';
import { projectedShots, shotContrast } from './shotContrast';

// 같은 틱·순서의 적탄을 비교한다. 다른 탄이 새로 보여도 기존 탄을 가리면 통과시킬 수 없다.
const limits = process.argv.includes('--limits');
const controls = z
  .record(z.string(), z.object({ digest: z.string(), mask: z.string().regex(/^[01]+$/) }))
  .parse(JSON.parse(await readFile('docs/graphics/impact-shots.json', 'utf8')));
const paths = [
  ['hold', [[123, 134]]],
  [
    'slash',
    [
      [123, 134],
      [201, 206],
    ],
  ],
  [
    'saber-slam',
    [
      [192, 199],
      [221, 223],
    ],
  ],
  ['counter-chain', [[87, 107]]],
  [
    'saber-eclipse',
    [
      [1444, 1449],
      [1489, 1494],
      [1538, 1544],
    ],
  ],
] as const;
const game = new PlaySession();
const cloud = process.argv.includes('--dark') ? 900 : 0;
try {
  for (const [source, windows] of paths) {
    const ticks = windows.flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i));
    const { seed, mode, scene, initialSave, steps } = await readScenario(
      'tools/play/scenarios/' + source + '.json',
    );
    await game.start(seed, mode, scene, JSON.stringify(initialSave));
    const digest = createHash('sha256');
    const samples = [];
    let tick = 0,
      index = 0;
    for (const step of steps) {
      if (index === ticks.length) break;
      assert(!step.reload);
      if (step.input) await game.input(step.input);
      const end = tick + step.ticks;
      while (tick < end && index < ticks.length) {
        const target = Math.min(end, ticks[index]!);
        const state = await game.observe(target - tick, false, cloud);
        tick = target;
        assert('events' in state && state.tick === tick);
        if (tick !== ticks[index]) continue;
        index++;
        const points = await projectedShots(game.page);
        digest.update(JSON.stringify([tick, state.player, state.camera, state.events, points]));
        const row = await shotContrast(game.page, points);
        samples.push(...row.map((p) => ({ tick, ...p })));
      }
    }
    assert.equal(index, ticks.length);
    assert(samples.length > 0);
    const mask = samples.map((p) => (p.core >= 16 && p.outline >= 12 ? '1' : '0')).join('');
    const control = controls[source];
    assert(control);
    const hash = digest.digest('hex');
    const lost = samples
      .filter((_, i) => control.mask[i] === '1' && mask[i] === '0')
      .map(({ tick, index }) => [tick, index]);
    if (limits) {
      assert.equal(hash, control.digest, source + ' 탄·입력·시점');
      assert.equal(mask.length, control.mask.length, source + ' 표본 수');
      assert.deepEqual(lost, [], source + ' 이전에 보이던 탄의 추가 가림');
    }
    console.log(
      JSON.stringify({
        source,
        cloud,
        quality,
        digest: hash,
        frames: index,
        total: samples.length,
        readable: mask.split('1').length - 1,
        lost,
        ...(process.argv.includes('--frames') ? { samples } : {}),
      }),
    );
  }
} finally {
  await game.stop();
}
