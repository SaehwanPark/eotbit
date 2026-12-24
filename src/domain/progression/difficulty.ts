export const difficulties = ['easy', 'normal', 'hard'] as const;
export type Difficulty = (typeof difficulties)[number];
export interface Rating {
  readonly difficulty: Difficulty;
  readonly lowest: Difficulty;
  readonly best: Difficulty | null;
}

export function begin(difficulty: Difficulty = 'easy', best: Difficulty | null = null): Rating {
  return { difficulty, lowest: difficulty, best };
}

export function changeRating({ lowest, best }: Rating, difficulty: Difficulty): Rating {
  return {
    difficulty,
    best,
    lowest: difficulties.indexOf(difficulty) < difficulties.indexOf(lowest) ? difficulty : lowest,
  };
}

export function completed({ best, lowest }: Rating) {
  return best && difficulties.indexOf(best) > difficulties.indexOf(lowest) ? best : lowest;
}

export function cycleDifficulty(value: Difficulty, delta: number) {
  return difficulties[
    (difficulties.indexOf(value) + delta + difficulties.length) % difficulties.length
  ]!;
}
