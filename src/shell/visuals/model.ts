import { Mesh, MeshStandardMaterial, type BufferGeometry } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// 배포용 모델은 이미지와 버퍼를 모두 내장한다.
export async function loadModel(file: string, loader = new GLTFLoader()) {
  const response = await fetch('/assets/' + file, { signal: AbortSignal.timeout(4000) });
  if (!response.ok) throw Error(file + ' HTTP ' + response.status);
  return loader.parseAsync(await response.arrayBuffer(), '/assets/');
}

export function part(model: Awaited<ReturnType<typeof loadModel>>, name: string) {
  const mesh = model.scene.getObjectByName(name);
  if (
    !(mesh instanceof Mesh) ||
    !(mesh.material instanceof MeshStandardMaterial) ||
    !mesh.geometry.hasAttribute('normal') ||
    !mesh.geometry.getAttribute('position')?.count
  )
    throw Error(name + ' 메시·재질·법선 오류');
  return mesh as Mesh<BufferGeometry, MeshStandardMaterial>;
}
