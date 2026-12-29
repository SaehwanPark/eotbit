import { Box3, SRGBColorSpace, type Scene } from 'three';
import { loadModel, part } from './model';

export async function placeSlab(scene: Scene) {
  const model = await loadModel('court');
  const slab = part(model, 'Slab');
  if (slab.material.map?.colorSpace !== SRGBColorSpace || !slab.geometry.hasAttribute('uv'))
    throw Error('석판 재질·법선·UV 오류');
  const bounds = new Box3().setFromObject(model.scene, true);
  const deviation = Math.max(
    Math.abs(bounds.min.x + 0.5),
    Math.abs(bounds.max.x - 0.5),
    Math.abs(bounds.min.z + 0.5),
    Math.abs(bounds.max.z - 0.5),
    Math.abs(bounds.min.y + 0.08),
    Math.abs(bounds.max.y),
  );
  if (!(deviation <= 0.001)) throw Error('석판 크기 또는 원점 오류');
  slab.receiveShadow = true;
  model.scene.position.set(0, 0.018, 0);
  scene.add(model.scene);
}
