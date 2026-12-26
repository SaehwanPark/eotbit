import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { quality } from './display';
import { PlaySession } from './session';
import { readScenario } from './scenario';
import { ringCoverage } from './ringCoverage';

const game = new PlaySession();
const cloud = process.argv.includes('--dark') ? 900 : 0;
// d0d42e9에서 같은 틱의 바깥 56점, 안쪽 56점 순이다. 다른 지점이 밝아져도 사라진 지점은 남긴다.
const masks = z.record(z.string(), z.string().regex(/^[01-]{112}$/));
const reference = process.argv.includes('--limits')
  ? z
      .object({ projection: z.string(), high: masks, low: masks })
      .parse(
        JSON.parse(
          await readFile(new URL('../../docs/graphics/palace-rings.json', import.meta.url), 'utf8'),
        ),
      )
  : null;
if (reference) assert.equal(cloud, quality === 'low' ? 900 : 0, '저사양은 --dark로 비교하세요.');
const hidden: { tick: number; rim: string; point: number }[] = [];
// 근위대의 돌격 세 번과 금관왕 두 번. 왼쪽 열부터 전조, 돌진 시작, 쳐내기.
const charges = [
  [2945, 2997, 3034],
  [3216, 3268, 3268],
  [3537, 3567, 3580],
  [9776, 9818, 9844],
  [10486, 10528, 10558],
] as const;
const hash = createHash('sha256');
const { seed, scene, mode, initialSave, steps } = await readScenario('chapter-5-2026');
const totals = charges.map(() => ({
  shown: 0,
  warned: 0,
  inner: 0,
  outer: 0,
  visible: 0,
  innerVisible: 0,
}));
let tick = 0,
  index = 0;
try {
  await game.start(seed, mode, scene, JSON.stringify(initialSave));
  for (const step of steps) {
    if (index === charges.length) break;
    assert(!step.reload);
    if (step.input) await game.input(step.input);
    const end = tick + step.ticks;
    while (tick < end && index < charges.length) {
      const [first, start, last] = charges[index]!;
      const advance = tick + 1 < first ? Math.min(end, first - 1) - tick : 1;
      const state = await game.observe(advance, false, cloud);
      tick += advance;
      if (tick < first) continue;
      assert('events' in state && state.tick === tick);
      const { events, player, camera, boss, field } = state;
      assert(field?.clock);
      for (const [at, name] of [
        [first, 'CHARGE_WARNING'],
        [start, 'CHARGE_START'],
        [last, 'ENEMY_PARRIED'],
      ] as const)
        if (tick === at)
          assert(
            events.some((e) => e.tick === at && e.type === name),
            name + ' ' + tick,
          );
      const { signals, flood } = await game.page.evaluate(() => window.__EOTBIT_PLAY__!.inspect());
      const { clock } = field;
      assert.equal(flood.marks.length, clock.warning ? Math.ceil(clock.remaining / 10) : 0);
      hash.update(JSON.stringify([tick, player, camera, boss, events, clock, signals]));
      const charge = signals.find((s) => s.name === 'ChargeSignal');
      const count = totals[index]!;
      if (charge) {
        const other = signals.find((s) => s.name === 'ChargeCountdown');
        assert(other);
        const [outer, inner] = await ringCoverage(
          game.page,
          [charge, other].map((s) => s.rim.map((p) => p.center)),
        );
        assert(outer && inner);
        if (reference) {
          const previous = reference[quality][tick];
          assert(previous, '기준에 없는 고리 ' + tick);
          const current = outer.mask + inner.mask;
          assert.equal(current.length, previous.length);
          for (let i = 0; i < current.length; i++)
            if (previous[i] === '1' && current[i] !== '1')
              hidden.push({
                tick,
                rim: i < outer.mask.length ? 'outer' : 'inner',
                point: i % outer.mask.length,
              });
        }
        count.shown++;
        if (flood.marks.length) count.warned++;
        count.outer += outer.gold + outer.pale;
        count.visible += outer.visible;
        count.inner += inner.gold + inner.pale;
        count.innerVisible += inner.visible;
        if (process.argv.includes('--frames'))
          console.log(
            JSON.stringify({ tick, warning: clock.warning, outer: outer.mask, inner: inner.mask }),
          );
      }
      if (tick === last) {
        assert(count.visible > 0 && count.outer > 0 && count.inner > 0);
        index++;
      }
    }
  }
  assert.equal(index, charges.length);
  const digest = hash.digest('hex');
  console.log(JSON.stringify({ totals, hash: digest }));
  if (reference) {
    assert.equal(digest, reference.projection, '시점·고리·전투 기록');
    assert.equal(
      totals.reduce((n, v) => n + v.shown, 0),
      Object.keys(reference[quality]).length,
    );
    assert.deepEqual(hidden, [], '새로 가린 고리 지점 ' + JSON.stringify(hidden));
  }
} finally {
  await game.stop();
}
