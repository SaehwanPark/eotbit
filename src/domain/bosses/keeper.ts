export type KeeperStage = 2 | 3 | 4 | 5 | 6;
export function hasChain(stage: number): stage is KeeperStage {
  return stage >= 2 && stage <= 6;
}
export const keeperCycles = { 2: 720, 3: 450, 4: 420, 5: 480, 6: 420 } as const;
export const keeperPatterns = {
  2: '연속 파도',
  3: '재돌진',
  4: '교대 파동',
  5: '지연 돌격',
  6: '겹돌풍',
} as const;

// 체력 비율로 전환해도 이전 돌격을 쳐낸 2.5초는 모두 돌려준다.
export function chainStart(
  stage: KeeperStage,
  tick: number,
  groggyUntil: number,
  clockAge: number,
) {
  const first = Math.max(tick, groggyUntil);
  if (stage !== 5) return first;
  const age = clockAge + first - tick;
  return first + ((120 - (age % 240) + 240) % 240);
}

// 방향은 전조 시작 때 확정한다. 파도와 돌풍의 피난 지점은 렌더러와 판정이 공유한다.
export type Refuge = -1 | 1;
export const fixedStone = { x: 0, z: 5, radius: 3.4 };
export function keeperBeat(stage: KeeperStage, age: number) {
  switch (stage) {
    case 2: {
      const rock: Refuge | null = age < 198 ? 1 : age < 490 ? -1 : null;
      return {
        kind: 'water',
        rock,
        cast: age === 64 || age === 356,
        warning: age === 516 ? 48 : 0,
        fire: age === 564,
      } as const;
    }
    case 3:
      return {
        kind: 'horn',
        second: age >= 180,
        warning: age === 18 ? 48 : age === 180 ? 50 : 0,
        fire: age === 66 || age === 230,
      } as const;
    case 4:
      return {
        kind: 'bell',
        pulse: age === 60 ? 'white' : age === 156 ? 'black' : null,
        warning: age === 252 ? 42 : 0,
        fire: age === 294,
      } as const;
    case 5:
      return { kind: 'guard', warning: age === 60 ? 68 : 0, fire: age === 128 } as const;
    case 6:
      return {
        kind: 'wind',
        gust: age === 72 || age === 206,
        side: age <= 72 ? 1 : age >= 134 && age <= 206 ? -1 : 0,
        warning: age === 256 ? 44 : 0,
        fire: age === 300,
      } as const;
  }
}
