import type { Matrix4 } from 'three';
export function movePlate(matrix: Matrix4, focus: number, recoil: number, tick: number) {
  const lock = 0.12 * focus - 0.18 * recoil + 0.008 * Math.sin(tick * 0.04);
  matrix.makeTranslation(0, 0, lock);
}
