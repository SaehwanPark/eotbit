import type { Matrix4 } from 'three';

// 네 날개를 한 부품으로 돌려 조준하고, 발사할 때에는 뒤로 물리며 낮춘다.
export function movePlate(matrix: Matrix4, focus: number, recoil: number, tick: number) {
  const aim = 0.055 * focus + 0.012 * Math.sin(tick * 0.04);
  matrix.makeRotationY(aim);
  matrix.elements[13] = 0.008 * Math.sin(tick * 0.04) - 0.02 * recoil;
  matrix.elements[14] = 0.035 * focus - 0.07 * recoil;
}
