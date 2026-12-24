import type { Polarity } from '../combat/polarity';
import type { Point } from './graph';
import { bridgeColor } from './snow';

export type Support = { height: number; fixed: boolean };
// 고정석·도약 경로와 끊어진 구간을 같은 좌표에서 판별한다.
export function episodeFloor(stage: number, p: Point, polarity: Polarity): Support | null {
  if (stage === 4 && p.x >= 39 && p.x <= 81 && Math.abs(p.z + 54) < 15) {
    const color = bridgeColor(p.x);
    const fixed = color === null;
    const supported = Math.abs(p.z + 54) <= 3.5 && (fixed || color === polarity);
    return { height: supported ? 0 : -Infinity, fixed };
  }
  return null;
}
