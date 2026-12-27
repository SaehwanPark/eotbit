import { Matrix4, MathUtils } from 'three';
import { movePlate } from '../../src/shell/visuals/dronePlates';

const matrix = new Matrix4();
const poses = new Map<string, number[]>();
// 부유 1주기와 사격 전 16틱부터 반동·이완까지 위상이 다른 기체를 함께 검사한다.
function pose(focus: number, recoil: number, tick: number) {
  movePlate(matrix, focus, recoil, tick);
  const values = matrix.toArray();
  poses.set(values.map((x) => x.toFixed(5)).join(','), values);
}
for (let tick = 0; tick <= 256; tick += 4) pose(0, 0, tick);
for (const id of [12, 26, 1102]) {
  for (let age = -16; age <= 12; age++) {
    const focus =
      1 - (age < 0 ? MathUtils.smoothstep(-age, 0, 16) : MathUtils.smoothstep(age, 1, 12));
    const recoil = age >= 0 && age < 10 ? Math.sin((age / 10) * Math.PI) : 0;
    pose(focus, recoil, age + id + 543);
  }
}
console.log(JSON.stringify([...poses.values()]));
