import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { z } from 'zod';
import { GameClient } from './client';
import { inputSchema, seedSchema, stepsSchema, modeSchema } from './protocol';

const steps = z
  .array(
    z.object({
      input: z.array(inputSchema).max(32).optional(),
      ticks: stepsSchema,
      expect: z.record(z.string(), z.json()).optional(),
      capture: z.boolean().optional(),
      reload: z.boolean().optional(),
    }),
  )
  .min(1);
const setupName = z.string().regex(/^[a-z0-9-]+$/);
const scenarioSchema = z.object({
  seed: seedSchema,
  mode: modeSchema.default('training'),
  setup: z.union([setupName, z.array(setupName).min(1)]).optional(),
  steps,
});
const source = process.argv[2] ?? 'tools/play/scenarios/movement.json';
const parsed = scenarioSchema.parse(JSON.parse(await readFile(source, 'utf8')));
// 기록에는 준비 입력도 펼쳐 넣어 나중에 공통 시나리오가 바뀌어도 그대로 재생한다.
const setup = [];
const names = typeof parsed.setup === 'string' ? [parsed.setup] : (parsed.setup ?? []);
for (const name of names) {
  const content = await readFile(
    new URL(`./scenarios/setup/${name}.json`, import.meta.url),
    'utf8',
  );
  setup.push(...steps.parse(JSON.parse(content)));
}
const scenario = { seed: parsed.seed, mode: parsed.mode, steps: [...setup, ...parsed.steps] };
await mkdir('.playtest', { recursive: true });
const folder = await mkdtemp('.playtest/run-');
const game = new GameClient();
const samples: [unknown[], unknown[]] = [[], []];

async function play(pass: 0 | 1) {
  const initial =
    pass === 0
      ? await game.run('game_start', { seed: scenario.seed, mode: scenario.mode })
      : await game.run('game_reset', { seed: scenario.seed });
  const observations = samples[pass];
  observations.push(initial);
  assert.equal(initial['tick'], 0);
  if (pass === 1) assert.deepStrictEqual(initial, samples[0][0]);
  let tick = 0;
  let loads = 0;
  for (const step of scenario.steps) {
    if (step.reload) {
      const restored = await game.run('game_reload');
      tick = 0;
      loads++;
      observations.push(restored);
      assert.equal(restored['tick'], 0);
      if (pass === 1) assert.deepStrictEqual(restored, samples[0][observations.length - 1]);
    }
    if (step.input?.length) await game.run('game_input', { events: step.input });
    const state = await game.run('game_step', { ticks: step.ticks });
    tick += step.ticks;
    observations.push(state);
    if (pass === 0 && step.capture) {
      const prefix = loads ? 'load-' + loads + '-' : '';
      await writeFile(`${folder}/${prefix}tick-${tick}.png`, await game.capture());
    }
    assert.equal(state['tick'], tick);
    if (step.expect) assert.partialDeepStrictEqual(state, step.expect);
    if (pass === 1) assert.deepStrictEqual(state, samples[0][observations.length - 1]);
  }
  const final = await game.run('game_observe');
  assert.deepStrictEqual(final, observations.at(-1));
  console.log(`재생 ${pass + 1} · ${tick}틱`, final['player']);
}

console.log('기록', folder);
const tools = await game.connect();
console.log('MCP', tools.join(', '));
try {
  await play(0);
  await play(1);
  console.log('초기화 전후 상태와 이벤트 일치');
} catch (error) {
  await game
    .capture()
    .then((data) => writeFile(`${folder}/failure.png`, data))
    .catch(() => undefined);
  await writeFile(`${folder}/failure.txt`, String(error));
  throw error;
} finally {
  try {
    await game.close();
  } finally {
    await writeFile(`${folder}/record.json`, JSON.stringify({ ...scenario, samples }, null, 2));
  }
}
