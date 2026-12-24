import type { Point } from './graph';

// 마른 바위 위에서는 파도가 발목 아래로 지나간다. 원형 해안은 동쪽이 높다.
export function coastHeight(x: number, z: number, gate: Point, shore: Point) {
  const d = Math.hypot(x - shore.x, z - shore.z);
  if (d < 32) return (x - shore.x) * 0.028 * Math.min(1, (32 - d) / 7);
  const near = Math.hypot(x - gate.x, z - gate.z);
  if (near < 23) {
    const rock = Math.min(Math.hypot(x - 10, z - gate.z - 6), Math.hypot(x + 10, z - gate.z + 6));
    return 1.2 * Math.min(1, Math.max(0, (6 - rock) / 3));
  }
  return 0;
}
