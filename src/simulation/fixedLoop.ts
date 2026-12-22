import { seconds } from '../domain/shared/units';
import type { GameEvent } from './events';

export const HZ = 60;
export const FIXED_DT = seconds(1 / HZ);
const MAX_FRAME_DT = 0.05;
export const HIT_STOP_SECONDS = seconds(0.04);

export class HitStop {
  private pending = false;

  onEvent(type: GameEvent['type']) {
    // 십자 빔처럼 한 틱에 여러 번 닿아도 정지 시간은 한 번만 쓴다.
    if (type === 'ENEMY_PARRIED' || type === 'PERFECT_ABSORB' || type === 'PERFECT_BEAM')
      this.pending = true;
  }

  consume() {
    if (!this.pending) return 0;
    this.pending = false;
    return HIT_STOP_SECONDS;
  }
}

// 시간의 소수 부분은 다음 렌더 프레임으로 이월한다. 탭 복귀 후에는 최대 3틱만 따라간다.
export function createFixedLoop(tick: () => void, impact?: HitStop) {
  let remainder = 0;
  return (frameSeconds: number) => {
    remainder += Math.max(0, Math.min(frameSeconds, MAX_FRAME_DT)) * HZ;
    let ticks = 0;
    while (remainder >= 1) {
      tick();
      ticks++;
      // 판정 틱 번호는 건드리지 않고 다음 틱까지 필요한 실제 시간만 늘린다.
      remainder -= 1 + (impact?.consume() ?? 0) * HZ;
    }
    return ticks;
  };
}
