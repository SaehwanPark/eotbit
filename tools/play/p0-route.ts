import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { newJourney } from '../../src/domain/progression/journey';
import { planChapter } from './expedition/measured';
import { readScenario } from './scenario';

// rated-normal-2026-0의 첫 장만 생성한다. 다른 장의 정책이 바뀌어도 원본 입력을 확인한다.
const seed = 2026;
const pilot = planChapter(newJourney(seed), false, {
  strategy: 'ordinary',
  select: 'normal',
  oneAttempt: true,
  fieldCadence: 8,
  lateCadence: 8,
  bossCadence: 5,
  finalCadence: 5,
  bossStyle: 'kite',
  finalStyle: 'kite',
});
const steps = pilot.steps.map(({ ticks, input }) => ({ ticks, input }));
const route = { mode: 'field', seed, scene: 'rated', steps };
const raw = JSON.stringify(route);
const digest = createHash('sha256').update(raw).digest('hex');
assert.equal(
  digest,
  '45fd9be02fc7b2f3d6ce1387adadd97088dffa556baacedfdf92f609c35d1389',
  '입력 변경으로 P0 비교를 중지합니다. 기준 SHA에서 생성한 입력을 재사용하세요.',
);
assert.deepEqual(
  pilot.events.filter((e) => e.type === 'BOSS_DEFEATED').map((e) => e.tick),
  [5016, 12893],
);
await mkdir('.playtest', { recursive: true });
const folder = await mkdtemp('.playtest/p0-route-');
const path = folder + '/route.json';
await writeFile(path, raw);
assert.deepEqual(await readScenario(path), { ...route, initialSave: undefined });
await writeFile(folder + '/events.json', JSON.stringify(pilot.events));
console.log(path, digest);
