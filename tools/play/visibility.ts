import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { z } from 'zod';
import { GameClient } from './client';
import { readScenario } from './scenario';

// 출발을 늦추면 적의 순찰 위치도 달라진다. 같은 입력에서 30초 주기 구름만 15초 옮긴다.
const cloudOffsets = [720, 1620];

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
  if (offset === cloudOffsets[0])
    await game.run('game_start', {
      seed: scenario.seed,
      mode: scenario.mode,
      scene: scenario.scene,
      initialSave: JSON.stringify(scenario.initialSave),
    });
  else await game.run('game_reset');
  let tick = 0;
  const samples = [];
  for (const step of scenario.steps) {
    if (step.input?.length) await game.run('game_input', { events: step.input });
    const end = tick + step.ticks;
    while (tick < end) {
      const until = Math.min(end, shots[samples.length]!);
      const state = await game.run('game_step', {
        ticks: until - tick,
        brief: until !== shots[samples.length],
        cloudOffset: offset,
      });
      tick = until;
      if (tick !== shots[samples.length]) continue;
      const point = sample.parse(state);
      assert.equal(point.tick, tick);
      samples.push(point);
      await writeFile(`${dir}/cloud-${offset}-tick-${tick}.png`, await game.capture());
      if (samples.length === shots.length) return samples;
    }
  }
  throw new Error('마지막 판정까지 진행하지 못했습니다.');
}

try {
  await game.connect();
  const first = await compare(cloudOffsets[0]!);
  const second = await compare(cloudOffsets[1]!);
  assert(
    first.at(-1)?.events.some((e) => e.type === 'BOSS_DEFEATED'),
    '선돌지기 격파까지 재현',
  );
  await writeFile(dir + '/result.json', JSON.stringify({ cloudOffsets, first, second }));
  for (const [i, tick] of shots.entries()) {
    assert.deepStrictEqual(first[i], second[i]);
    const images = await Promise.all(
      cloudOffsets.map((offset) => readFile(`${dir}/cloud-${offset}-tick-${tick}.png`)),
    );
    assert(!images[0]!.equals(images[1]!), tick + '틱 구름 명암이 같습니다.');
  }
  console.log(`시드 ${scenario.seed} · ${shots.length}쌍의 판정 및 이벤트 일치 · ${dir}`);
} finally {
  await game.close();
}
