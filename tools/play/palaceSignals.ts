import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { PlaySession } from './session';
import { readScenario } from './scenario';
import { ringCoverage } from './ringCoverage';

const game = new PlaySession();
const cloud = process.argv.includes('--dark') ? 900 : 0;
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
  console.log(JSON.stringify({ totals, hash: hash.digest('hex') }));
} finally {
  await game.stop();
}
