import {
  Box3,
  GridHelper,
  Mesh,
  MeshStandardMaterial,
  SRGBColorSpace,
  type Scene,
  type WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';

export async function placeSlab(scene: Scene, renderer: WebGLRenderer) {
  const loader = new GLTFLoader();
  let transcoder: KTX2Loader | undefined;
  let file = 'slab.glb';
  try {
    // 압축 비교용 빌드에서만 디코더를 포함한다.
    if (import.meta.env.MODE === 'art') {
      const variant = new URLSearchParams(location.search).get('slab');
      if (variant === 'meshopt') {
        const { MeshoptDecoder } = await import('three/addons/libs/meshopt_decoder.module.js');
        loader.setMeshoptDecoder(MeshoptDecoder);
        file = 'meshopt.glb';
      } else if (variant === 'ktx2') {
        const { KTX2Loader } = await import('three/addons/loaders/KTX2Loader.js');
        transcoder = new KTX2Loader().detectSupport(renderer);
        loader.setKTX2Loader(transcoder);
        file = 'ktx2.glb';
      }
    }
    const response = await fetch('/assets/' + file, { signal: AbortSignal.timeout(4000) });
    if (!response.ok) throw Error('석판 HTTP ' + response.status);
    const model = await loader.parseAsync(await response.arrayBuffer(), '/assets/');
    const slab = model.scene.getObjectByName('Slab');
    if (
      !(slab instanceof Mesh) ||
      !(slab.material instanceof MeshStandardMaterial) ||
      slab.material.map?.colorSpace !== SRGBColorSpace ||
      !slab.geometry.hasAttribute('uv') ||
      !slab.geometry.hasAttribute('normal')
    )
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
    if (import.meta.env.MODE === 'art') {
      const scale = new GridHelper(1, 10, 0x223642, 0xa3b1b1);
      scale.position.y = 0.002;
      model.scene.add(scale);
    }
    scene.add(model.scene);
  } finally {
    transcoder?.dispose();
  }
}
