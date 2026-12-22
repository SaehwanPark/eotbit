import { seconds } from '../domain/shared/units';

export const HZ = 60;
export const FIXED_DT = seconds(1 / HZ);
const MAX_FRAME_DT = 0.05;

// 시간의 소수 부분은 다음 렌더 프레임으로 이월한다. 탭 복귀 후에는 최대 3틱만 따라간다.
export function createFixedLoop(tick: () => void) {
  let remainder = 0;
  return (frameSeconds: number) => {
    remainder += Math.max(0, Math.min(frameSeconds, MAX_FRAME_DT)) * HZ;
    const ticks = Math.floor(remainder);
    remainder -= ticks;
    for (let i = 0; i < ticks; i++) tick();
    return ticks;
  };
}
