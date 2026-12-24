import { seals } from '../world/snow';
import { keepers, rulers } from './chapters';
import type { Chapter } from './episode';
import { newJourney, type Journey } from './journey';
import { chapters } from './travel';

export interface Duel {
  readonly stageId: Chapter;
  readonly target: 'monolith' | 'eclipse' | 'night';
  readonly name: string;
}

export const duels: readonly Duel[] = [
  ...chapters.flatMap((stageId): Duel[] => [
    { stageId, target: 'monolith', name: keepers[stageId - 1]! },
    { stageId, target: 'eclipse', name: rulers[stageId - 1]! },
  ]),
  { stageId: 7, target: 'night', name: '해가 뜨기 전의 것 · 첫밤' },
];

// 연습장은 본편의 장별 기록과 자원을 참조하지 않는다. 임시 충전만 매 시도 보충한다.
export function practiceJourney(saved: Journey, { stageId, target }: Duel): Journey {
  return {
    ...newJourney(saved.seed),
    stageId,
    build: saved.build,
    rating: saved.rating,
    heals: saved.heals,
    introSeen: true,
    bosses: { monolith: target !== 'monolith', eclipse: false },
    ...(stageId === 3 ? { lamp: true } : {}),
    ...(stageId === 4 ? { seals } : {}),
    ...(stageId === 7 ? { mirror: true, night: target === 'night' } : {}),
  };
}
