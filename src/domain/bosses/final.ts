// 연결 해제와 보호막 대기 동안에는 다음 연계의 시계를 진행하지 않는다.
export const exchange = { swap: 66, beam: 72, aim: 188, rush: 234, cycle: 342 } as const;
export const sealChain = { arm: 24, sweep: 72, aim: 114, rush: 168 } as const;
export const reversal = { warning: 42, turn: 72, speed: 0.026 } as const;
export function sweepRotation(angle: number, elapsed: number, reverse: boolean) {
  const step = reverse ? Math.min(elapsed, reversal.turn * 2 - elapsed) : elapsed;
  return angle + step * reversal.speed;
}
