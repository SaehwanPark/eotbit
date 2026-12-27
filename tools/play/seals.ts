import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readScenario } from './scenario';
import { PlaySession } from './session';
import { orders } from './expedition/snow';

// 여섯 순서로 빈 방을 방문한다. 두 봉인 뒤 서리종, 마지막 봉인 뒤 비석과 저장 복원까지 이어진다.
const game = new PlaySession();
const cloud = process.argv.includes('--dark') ? 900 : 0;
try {
  for (const [index, order] of orders.entries()) {
    const source = 'snow-' + (index + 1);
    const { seed, mode, scene, steps } = await readScenario(source);
    await game.start(seed, mode, scene);
    const digest = createHash('sha256');
    const crossings: number[][] = [],
      visits: number[][] = [],
      marks: number[][] = [];
    let previous = -1,
      cleared = 0,
      reloaded = false,
      last = 0;
    for (const step of steps) {
      if (step.reload) {
        assert.equal(cleared, 3);
        reloaded = true;
        await game.reload();
      }
      if (step.input) await game.input(step.input);
      const state = await game.observe(step.ticks, false, cloud);
      assert('journey' in state && state.journey && state.field);
      if (step.expect) assert.partialDeepStrictEqual(state, step.expect);
      const { player, field, journey, tick, events } = state;
      digest.update(JSON.stringify([tick, player, field, journey, events]));
      const seals = journey.seals ?? [];
      assert.deepEqual(seals, order.slice(0, seals.length));
      assert(seals.length >= cleared);
      if (reloaded) {
        assert.equal(field.site, 5);
        assert.equal(journey.checkpoint, 'midpoint');
        assert.equal(tick, 1);
        assert.deepEqual(seals, order);
        assert.equal(journey.bosses.monolith, true);
        assert.equal(journey.bosses.eclipse, false);
        continue;
      }
      if (seals.length !== cleared) {
        cleared = seals.length;
        marks.push([tick, cleared]);
      }
      if (field.site !== previous) {
        previous = field.site;
        visits.push([tick, previous]);
      }
      if (step.capture) crossings.push([tick, Math.round(player.x), Math.round(player.z), cleared]);
      last = tick;
    }
    assert(reloaded);
    console.log(
      JSON.stringify({
        source,
        order,
        last,
        visits,
        marks,
        digest: digest.digest('hex'),
        ...(process.argv.includes('--frames') ? { crossings } : {}),
      }),
    );
  }
} finally {
  await game.stop();
}
