import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { z } from 'zod';
import { GameClient } from './client';
import { readScenario } from './scenario';

// 구름은 30초 주기로 움직인다. 입구에서 15초 차이로 출발해 같은 전투를 비교한다.
const startAt = [720, 1620];

const sample = z.object({
  tick: z.number(),
  player: z.object({
    x: z.number(),
    z: z.number(),
    hp: z.number(),
    stamina: z.number(),
    gauge: z.number(),
    polarity: z.string(),
  }),
  boss: z.object({ hp: z.number(), phase: z.number() }).nullable(),
  events: z.array(
    z.object({ tick: z.number(), type: z.string(), polarity: z.string().optional() }),
  ),
});
const scenario = await readScenario('tools/play/scenarios/monolith.json');
// 경로에 포함된 전조·방어·착지 캡처를 기준으로 비교한다.
let elapsed = 0;
const shots = scenario.steps.flatMap((step) => {
  elapsed += step.ticks;
  return step.capture && !step.reload ? [elapsed] : [];
});
const game = new GameClient();
await mkdir('.playtest', { recursive: true });
const dir = await mkdtemp('.playtest/visibility-');

async function compare(offset: number) {
  if (offset === startAt[0])
    await game.run('game_start', { seed: scenario.seed, mode: scenario.mode });
  else await game.run('game_reset');
  await game.run('game_step', { ticks: offset });
  let tick = 0;
  const samples = [];
  for (const step of scenario.steps) {
    if (step.input?.length) await game.run('game_input', { events: step.input });
    const end = tick + step.ticks;
    while (tick < end) {
      const until = Math.min(end, shots[samples.length]!);
      const state = await game.run('game_step', { ticks: until - tick });
      tick = until;
      if (tick !== shots[samples.length]) continue;
      const point = sample.parse(state);
      assert.equal(point.tick, tick + offset);
      samples.push({
        tick,
        player: point.player,
        boss: point.boss,
        events: point.events.map((event) => ({ ...event, tick: event.tick - offset })),
      });
      await writeFile(`${dir}/start-${offset}-tick-${tick}.png`, await game.capture());
      if (samples.length === shots.length) return samples;
    }
  }
  throw new Error('마지막 판정까지 진행하지 못했습니다.');
}

try {
  await game.connect();
  const first = await compare(startAt[0]!);
  const second = await compare(startAt[1]!);
  await writeFile(dir + '/result.json', JSON.stringify({ startAt, first, second }));
  for (let i = 0; i < shots.length; i++) assert.deepStrictEqual(first[i], second[i]);
  console.log(`시드 ${scenario.seed} · ${shots.length}쌍의 판정 및 이벤트 일치 · ${dir}`);
} finally {
  await game.close();
}
