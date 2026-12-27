import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import type { Playback } from './profileInput';
import { readScenario } from './scenario';

const marker = z.object({
  type: z.string(),
  tick: z.int(),
  boss: z.string().optional(),
  source: z.string().optional(),
  damage: z.number().optional(),
  weak: z.boolean().optional(),
  target: z.number().nullable().optional(),
  site: z.int().optional(),
  resonance: z.int().optional(),
  key: z.string().optional(),
});
const sample = z.object({
  tick: z.int(),
  journey: z.json().optional(),
  charge: z.object({ absorbed: z.number(), overflow: z.number() }).optional(),
  events: z.array(z.unknown()).optional(),
});
const state = z.object({
  seed: z.int(),
  stageId: z.int(),
  resonance: z.int(),
  clears: z.int(),
  completions: z.int(),
  heals: z.int(),
  ending: z.boolean(),
  build: z.object({
    saber: z.int(),
    stats: z.object({ vit: z.int(), end: z.int(), str: z.int(), res: z.int(), pol: z.int() }),
  }),
});

export interface ChapterRecord {
  chapter: number;
  choose: boolean;
  charge: z.infer<typeof sample>['charge'];
  seed: number;
  from: z.infer<typeof state>;
  initial: z.infer<typeof sample>['journey'];
  inputs: Playback;
  events: z.infer<typeof marker>[];
  phase: number;
  victory: number;
  settled: z.infer<typeof state>;
  continued: boolean;
  tick: number;
}

// 긴 입력의 중간 표본에는 틱만 있다. 저장을 다시 열 때마다 누적 이벤트가 새로 시작된다.
export async function chaptersInRecord(path: string) {
  const { steps, seed, scene } = await readScenario(path);
  const data = z
    .object({ samples: z.array(z.array(sample).min(1)).min(1).max(2) })
    .parse(JSON.parse(await readFile(path, 'utf8')));
  const first = data.samples[0]!;
  if (data.samples[1])
    assert.deepEqual(first, data.samples[1], '초기화 전후의 재생 결과가 다릅니다.');
  const chapters: ChapterRecord[] = [];
  let start = 0;
  for (let i = 0; i < first.length;) {
    const entry = first[i++]!;
    assert.equal(entry.tick, 0);
    const from = state.parse(entry.journey);
    let end = entry;
    while (i < first.length && first[i]!.tick !== 0) {
      const step = first[i++]!;
      if (step.journey && step.events) end = step;
    }
    const stop = steps.findIndex((s, n) => n > start && s.reload);
    const inputs = steps
      .slice(start, stop < 0 ? undefined : stop)
      .map((s) => ({ input: s.input ?? [], ticks: s.ticks }));
    start = stop;
    const events = z.array(marker).parse(end.events);
    const chapter = from.stageId;
    const phase = events
      .slice()
      .reverse()
      .find((e) => e.type === 'BOSS_PHASE' && e.boss === 'eclipse');
    // 새 회차 시작을 확인하는 짧은 마지막 구간은 첫 장 통계에 더하지 않는다.
    if (!phase) {
      const previous = chapters.at(-1);
      if (previous?.chapter === 7 && chapter === 1) {
        assert.equal(from.seed, seed);
        assert.equal(from.completions, previous.settled.completions);
        assert.equal(from.resonance, previous.settled.resonance);
        assert.deepEqual(from.build, previous.settled.build);
        previous.continued = true;
      }
      continue;
    }
    assert.equal(seed, from.seed);
    const victory = events
      .slice()
      .reverse()
      .find((e) => e.type === 'BOSS_DEFEATED')!;
    assert.equal(victory.boss, 'eclipse');
    const settled = state.parse(end.journey);
    chapters.push({
      chapter,
      choose: scene === 'rated' && chapter === 1,
      seed,
      from,
      initial: entry.journey,
      charge: end.charge,
      inputs,
      events,
      phase: phase.tick,
      victory: victory.tick,
      settled,
      continued: false,
      tick: end.tick,
    });
  }
  assert(chapters.length > 0, '장 보스 격파까지의 Chrome 기록이 필요합니다.');
  return chapters;
}
