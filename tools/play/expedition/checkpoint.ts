import type { Chapter } from '../../../src/domain/progression/episode';
import { newJourney, type Journey } from '../../../src/domain/progression/journey';
import { chapters, travelTo } from '../../../src/domain/progression/travel';
import { begin, type Difficulty } from '../../../src/domain/progression/difficulty';
import { seals } from '../../../src/domain/world/snow';

export const forgeGoals = [2, 3, 5, 6, 8, 9, 10] as const;
export const pattern = [
  'vit',
  'str',
  'res',
  'vit',
  'end',
  'str',
  'pol',
  'vit',
  'res',
  'str',
] as const;

// 해당 구간만 반복할 때 쓰는 비석 저장. 연속 완주에서는 이전 장의 실제 저장을 사용한다.
export function checkpoint(
  stage: Exclude<Chapter, 1>,
  difficulty: Difficulty,
  where: 'entrance' | 'midpoint' | 'threshold',
  seed = 2026,
): Journey {
  let data = newJourney(seed);
  for (const n of chapters.slice(1, stage)) {
    data = travelTo(
      {
        ...data,
        ...(data.stageId === 4 ? { seals } : {}),
        introSeen: true,
        clears: 1,
        bosses: { monolith: true, eclipse: true },
      },
      n,
      'entrance',
    )!;
  }
  const middle = where !== 'entrance';
  const end = where === 'threshold';
  const stats = { vit: 15, end: 12, str: 10, res: 12, pol: 10 };
  const goal = stage * 10 - (end ? 0 : middle ? 5 : 10);
  for (let i = 10; i < goal; i++) stats[pattern[i % pattern.length]!]++;
  const saber = middle ? forgeGoals[stage - 1]! - Number(!end) : forgeGoals[stage - 2]!;
  return {
    ...data,
    rating: begin(difficulty),
    introSeen: true,
    heals: 6,
    checkpoint: where,
    activated: end
      ? ['entrance', 'midpoint', 'threshold']
      : middle
        ? ['entrance', 'midpoint']
        : ['entrance'],
    bosses: { monolith: middle, eclipse: false },
    build: { ...data.build, stats, saber },
    ...(middle && stage === 4 ? { seals } : {}),
    ...(middle && stage === 7 ? { mirror: true } : {}),
    ...(middle && stage === 3 ? { lamp: true } : {}),
    shortcutOpen: middle && (stage === 2 || stage === 5),
  };
}
