import { weather } from './grain';
import { Float32BufferAttribute, type Group } from 'three';
import { part, loadModel } from './model';
import { shoulderHeight, shoulderWidth } from './grip';

export type ArmorKit = ReturnType<typeof readArmorKit>;

// GLB의 네 부품은 모두 발밑 원점의 직립 자세다. 어깨판만 위팔 관절 기준으로 옮긴다.
export function readArmorKit(data: Awaited<ReturnType<typeof loadModel>>) {
  const helm = part(data, 'Helm');
  const leather = part(data, 'Leather');
  const right = part(data, 'ShoulderR');
  const left = part(data, 'ShoulderL');
  for (const item of [helm, leather, right, left]) {
    if (
      item.position.lengthSq() > 1e-8 ||
      item.scale.distanceToSquared({ x: 1, y: 1, z: 1 }) > 1e-8 ||
      Math.abs(item.quaternion.w) < 0.99999 ||
      !item.geometry.hasAttribute('uv') ||
      !item.geometry.hasAttribute('color')
    )
      throw Error('갑옷 피벗·UV·정점 색 오류');
    item.castShadow = item.receiveShadow = true;
  }
  weather(leather.material, 'leather');
  const steel = helm.material;
  if (leather.material === steel || right.material !== steel || left.material !== steel)
    throw Error('갑옷의 금속과 가죽 재질 오류');
  for (const item of [helm, right, left]) {
    if (item.geometry.index) item.geometry = item.geometry.toNonIndexed();
    item.geometry.deleteAttribute('uv');
    // 내보내기 설정에 따라 RGB가 정규화 정수 또는 RGBA일 수 있다.
    const input = item.geometry.getAttribute('color');
    const rgb = new Float32BufferAttribute(input.count * 3, 3);
    for (let i = 0; i < input.count; i++)
      rgb.setXYZ(
        i,
        input.getX(i) * steel.color.r,
        input.getY(i) * steel.color.g,
        input.getZ(i) * steel.color.b,
      );
    item.geometry.setAttribute('color', rgb);
  }
  right.geometry.translate(-shoulderWidth, -shoulderHeight, 0);
  left.geometry.translate(shoulderWidth, -shoulderHeight, 0);
  return {
    steel,
    right,
    left,
    attach(body: Group) {
      body.add(helm, leather);
    },
  };
}

export async function loadArmorKit() {
  try {
    return readArmorKit(await loadModel('windward.glb'));
  } catch (error) {
    console.warn('[model] windward.glb 기본 투구와 어깨판을 사용합니다.', error);
    return null;
  }
}
