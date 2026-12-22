import { timing } from '../domain/combat/constants';
import { type Control } from './controls';
import { HZ } from './fixedLoop';

// 1비트 버튼마다 가장 최근의 누름 하나만 보관한다. 유지를 다시 누름으로 해석하지 않는다.
export class InputBuffer {
  private pending = 0;
  private readonly lastTick = new Float64Array(32);

  push(pressed: number, tick: number) {
    this.pending |= pressed;
    let bits = this.pending;
    while (bits !== 0) {
      const button = bits & -bits;
      const index = 31 - Math.clz32(button);
      if (pressed & button) this.lastTick[index] = tick;
      else if (tick - (this.lastTick[index] ?? 0) > timing.inputLifetime * HZ) this.consume(button);
      bits &= ~button;
    }
  }

  has(button: Control) {
    return !!(this.pending & button);
  }

  consume(button: number) {
    this.pending &= ~button;
  }

  clear() {
    this.pending = 0;
  }
}
