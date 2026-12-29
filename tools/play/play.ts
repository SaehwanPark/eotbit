import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { GameClient } from './client';
import { readScenario } from './scenario';

const args = process.argv.slice(2);
const checkReset = args.includes('--check-reset');
const source =
  args.find((arg) => arg !== '--check-reset') ?? 'tools/play/scenarios/sprint-pivot.json';
const scenario = await readScenario(source);
await mkdir('.playtest', { recursive: true });
const folder = await mkdtemp('.playtest/run-');
const game = new GameClient();
const samples: [unknown[], unknown[]] = [[], []];

async function play(pass: 0 | 1) {
  const initial =
    pass === 0
      ? await game.run('game_start', {
          seed: scenario.seed,
          mode: scenario.mode,
          scene: scenario.scene,
          initialSave: JSON.stringify(scenario.initialSave),
        })
      : await game.run('game_reset', { seed: scenario.seed });
  const observations = samples[pass];
  observations.push(initial);
  assert.equal(initial['tick'], 0);
  if (pass === 1) assert.deepStrictEqual(initial, samples[0][0]);
  let tick = 0;
  let loads = 0;
  for (const [index, step] of scenario.steps.entries()) {
    if (step.reload) {
      const restored = await game.run('game_reload');
      tick = 0;
      loads++;
      observations.push(restored);
      assert.equal(restored['tick'], 0);
      if (pass === 1) assert.deepStrictEqual(restored, samples[0][observations.length - 1]);
    }
    if (step.input?.length) await game.run('game_input', { events: step.input });
    // 긴 입력표에서 누적 이벤트를 매번 복제하면 기록 용량이 입력 수의 제곱으로 커진다.
    const brief =
      (scenario.steps.length > 500 || /^(compare|patrol|duel|rated|sigils|sunset)-/.test(source)) &&
      !step.capture &&
      !step.expect &&
      index < scenario.steps.length - 1;
    const state = await game.run('game_step', { ticks: step.ticks, brief });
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
  if (checkReset) {
    await play(1);
    console.log('초기화 전후 상태와 이벤트 일치');
  }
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
    await writeFile(
      `${folder}/record.json`,
      JSON.stringify({ ...scenario, samples: checkReset ? samples : [samples[0]] }, null, 2),
    );
  }
}
