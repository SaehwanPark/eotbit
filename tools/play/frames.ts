import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { z } from 'zod';
import { quality, viewport } from './display';
import { readScenario } from './scenario';
import { PlaySession } from './session';

// 전조 전후에 관찰만 더한다. 키와 버튼은 입력표에 적힌 원래 틱에만 보낸다.
const [source, ...ticks] = z
  .tuple([z.string()], z.coerce.number().int().positive())
  .parse(process.argv.slice(2));
assert(
  ticks.length > 0 && ticks.every((n, i) => i === 0 || n > ticks[i - 1]!),
  '장면과 오름차순 틱 목록을 지정하세요.',
);
const cloud = z.coerce
  .number()
  .int()
  .min(0)
  .max(1799)
  .parse(process.env['EOTBIT_CLOUD'] ?? '0');
const { mode, seed, scene, initialSave, steps } = await readScenario(source);
const game = new PlaySession(viewport);
await mkdir('.playtest', { recursive: true });
const folder = await mkdtemp('.playtest/frames-');
console.log(folder, { source, seed, scene, viewport, quality, cloud });
const failures: string[] = [];
let tick = 0;
let index = 0;
try {
  await game.start(seed, mode, scene, JSON.stringify(initialSave));
  game.page.on('console', (message) => {
    if (message.type() === 'error' || message.text().startsWith('[model] '))
      failures.push(message.text());
  });
  for (const step of steps) {
    assert(!step.reload, '재진입 전후는 pnpm run play로 검증하세요.');
    if (step.input?.length) {
      // PlaySession은 항상 창 중앙에서 시작한다. 해상도가 달라도 포인터 변위는 동일하다.
      await game.input(
        step.input.map((e) =>
          e.kind === 'pointer'
            ? { ...e, x: e.x + viewport.width / 2 - 640, y: e.y + viewport.height / 2 - 360 }
            : e,
        ),
      );
    }
    const end = tick + step.ticks;
    while (tick < end) {
      const next = Math.min(ticks[index]!, end);
      const capture = ticks[index] === next;
      const verify = next === end && step.expect;
      const state = await game.observe(next - tick, !capture && !verify, cloud);
      tick = next;
      assert.equal(state.tick, tick);
      if (capture) {
        const json = JSON.stringify(state);
        const pose = await game.page.evaluate(() => window.__EOTBIT_PLAY__!.inspect());
        assert.equal(pose.tick, tick);
        await writeFile(folder + '/' + tick + '-pose.json', JSON.stringify(pose));
        await writeFile(`${folder}/${tick}.json`, json);
        await game.page.screenshot({ path: `${folder}/${tick}.png` });
        console.log(tick, createHash('sha256').update(json).digest('hex'));
        index++;
      }
      if (verify) assert.partialDeepStrictEqual(state, verify);
      if (index === ticks.length) break;
    }
    if (index === ticks.length) break;
  }
  assert.equal(index, ticks.length, '지정한 틱까지 입력이 없습니다.');
  assert.deepEqual(failures, []);
} finally {
  await game.stop();
}
