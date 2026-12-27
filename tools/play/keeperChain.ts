import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readScenario } from './scenario';
import { PlaySession } from './session';

// 첫 빔만 막는 경로에 없는 2단계 조준, 사망·재도전, 빔 도중 속성 반전을 비교한다.
const game = new PlaySession({ width: 1280, height: 720 });
const cloud = process.argv.includes('--dark') ? 900 : 0;
const limits = process.argv.includes('--limits');
// 순서대로 첫 격파, 빔 조준·발사, 흡수, 돌격 신호와 중첩, 2단계 빔, 결투에서 마지막 흑→백 전환.
const routes = [
  ['episode-1-2026', 3361, 207, 132, 30, 9, null],
  ['episode-1-2026-side', 4251, 207, 132, 30, 9, null],
  ['trial-1-counter', 2968, 1164, 236, 180, 174, 2884],
  ['trial-1-range', 3599, 1362, 105, 210, 174, 3506],
] as const;
try {
  for (const [source, win, count, guard, both, phase, reversal] of routes) {
    const { seed, mode, initialSave, steps, scene } = await readScenario(source);
    await game.start(seed, mode, scene, JSON.stringify(initialSave));
    const practice = reversal !== null;
    const hash = createHash('sha256');
    let load = 0,
      tick = 0,
      victory = 0,
      active = 0,
      blocked = 0,
      overlap = 0,
      second = 0,
      max = 0;
    const changes: [number, string][] = [];
    let color = '';
    for (const step of steps) {
      if (step.reload) {
        await game.reload();
        load++;
        tick = 0;
        color = '';
      }
      if (step.input) await game.input(step.input);
      const end = tick + step.ticks;
      while (tick < end) {
        // 본편의 첫 진입 이전만 묶고, 전투 중에는 죽었다 다시 도전하는 구간까지 매 틱 본다.
        const n = practice || tick >= 2665 ? 1 : Math.min(end, 2665) - tick;
        tick += n;
        const row = await game.page.evaluate(
          ({ n, cloud }) => {
            const run = window.__EOTBIT_PLAY__!;
            const s = run.advance(n, cloud);
            const { rays, beams, keeper, signals } = run.inspect();
            return {
              tick: s.tick,
              boss: s.boss,
              events: s.events.filter((e) => e.tick === s.tick),
              player: s.player,
              camera: s.camera,
              rays,
              beams,
              keeper,
              signals: signals.length,
            };
          },
          { n, cloud },
        );
        assert.equal(row.tick, tick);
        const { boss, events, player, camera, rays, beams, keeper, signals } = row;
        hash.update(JSON.stringify([load, tick, boss, events, player, camera, beams, signals]));
        if (events.some((e) => e.type === 'BOSS_DEFEATED' && e.boss === 'monolith')) victory = tick;
        if (boss?.kind !== 'monolith' || !beams.length) {
          color = '';
          continue;
        }
        assert(keeper && beams.length === 1 && rays.length === 1);
        const beam = beams[0]!,
          origin = rays[0]!.start;
        assert.equal(beam.color, boss.polarity);
        if (color !== beam.color) changes.push([tick, beam.color]);
        color = beam.color;
        max = Math.max(
          max,
          Math.hypot(keeper.x - origin.x, keeper.y - origin.y, keeper.z - origin.z),
        );
        active++;
        if (beam.blocked) blocked++;
        if (signals) overlap++;
        if (boss.phase === 2) second++;
      }
      if (victory && !practice) break;
    }
    assert.equal(victory, win);
    assert.deepEqual([active, blocked, overlap, second], [count, guard, both, phase]);
    if (practice) {
      assert.equal(load, 2);
      assert.deepEqual(changes.slice(-2), [
        [reversal - 120, 'black'],
        [reversal, 'white'],
      ]);
    }
    if (limits) assert(max < 1e-4, source + ' 빔 원점 차이 ' + max);
    console.log(
      JSON.stringify({
        source,
        cloud,
        load,
        victory,
        active,
        blocked,
        overlap,
        second,
        max,
        changes,
        digest: hash.digest('hex'),
      }),
    );
  }
} finally {
  await game.stop();
}
