import type { Difficulty } from '../progression/difficulty';

// 15틱 연사 사이에 같은 틱 처치의 첫 발을 4틱씩 분산한다.
export function counterPlan(difficulty: Difficulty, elite: boolean, order: number) {
  if (difficulty === 'easy') return null;
  const hard = difficulty === 'hard';
  return {
    delay: (hard ? 36 : 48) + 4 * order,
    interval: 15,
    count: hard ? (elite ? 3 : 2) : 1,
    gauge: hard ? 10 : 16,
    damage: hard ? 3 : 4,
  };
}
