import type { Bosses } from './growth';

export const chapterNames = [
  '바람마루',
  '검은돌가',
  '붉은 협곡',
  '눈먼 설원',
  '잠긴 왕도',
  '하늘의 묘지',
  '엇빛의 틈',
] as const;
export type Chapter = 1 | 2 | 3 | 4 | 5 | 6 | 7;

// 이전 회차의 장비 해금은 이번 회차의 출구를 열지 않는다.
export function windcrestExit(bosses: Bosses): Chapter {
  return bosses.eclipse ? 2 : 1;
}
