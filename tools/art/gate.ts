import { Vector3 } from 'three';
import { gate } from '../../src/shell/visuals/field/bossCourt';
import { loadModel, part } from '../../src/shell/visuals/model';

// GLB의 각 삼각형이 기존 받침 사이의 9.7m 폭과 높이 7.5m를 침범하지 않는지 검사한다.
export async function gateClearance() {
  const model = await loadModel('gateway.glb');
  const mesh = part(model, 'Gateway');
  const pos = mesh.geometry.getAttribute('position');
  const indices = mesh.geometry.index;
  const count = indices?.count ?? pos.count;
  if (!mesh.geometry.hasAttribute('uv') || count % 3 !== 0) throw Error('관문 메시·UV 오류');
  mesh.updateMatrix();
  const p = new Vector3();
  let headroom = Infinity;
  for (let i = 0; i < count; i += 3) {
    let left = Infinity,
      right = -Infinity,
      bottom = Infinity;
    for (let j = i; j < i + 3; j++) {
      p.fromBufferAttribute(pos, indices?.getX(j) ?? j).applyMatrix4(mesh.matrix);
      if (!Number.isFinite(p.x + p.y + p.z)) throw Error('관문 정점 오류');
      left = Math.min(left, p.x);
      right = Math.max(right, p.x);
      bottom = Math.min(bottom, p.y);
    }
    // 세로로 길게 깎은 마름모의 반폭은 1.14 / √2m다. 양옆으로 약 0.67m씩 비운다.
    if (left < 1.4799 && right > -1.4799) throw Error('관문의 마름모를 가리는 부조');
    if (left < 4.8499 && right > -4.8499) headroom = Math.min(headroom, bottom);
  }
  if (!Number.isFinite(headroom) || headroom < 7.4999)
    throw Error('관문 통행 여유 부족 ' + headroom);
  // 설치 전 모델과 접합할 기존 문 면을 Blender에 넘긴다.
  const base = gate(true);
  const support = Array.from(base.geometry.getAttribute('position').array);
  base.geometry.dispose();
  base.material.dispose();
  mesh.geometry.dispose();
  mesh.material.dispose();
  return { triangles: count / 3, headroom, support };
}
