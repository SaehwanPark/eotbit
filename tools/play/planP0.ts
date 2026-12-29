import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { newJourney } from '../../src/domain/progression/journey';
import { planChapter } from './expedition/measured';

export function planP0() {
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
  const events = pilot.events;
  const eventDigest = createHash('sha256').update(JSON.stringify(events)).digest('hex');
  assert.equal(
    eventDigest,
    '0d9fb2663b1d8528f63adcd604dd05e5fccf36e84af9494060197918924ae87f',
    'P0 기준 사건 변경',
  );
  return { route, raw, digest, events, eventDigest };
}
