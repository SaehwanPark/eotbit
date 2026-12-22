import {
  BlendFunction,
  EffectComposer,
  EffectPass,
  FXAAEffect,
  RenderPass,
  SelectiveBloomEffect,
} from 'postprocessing';
import {
  HalfFloatType,
  UnsignedByteType,
  type Object3D,
  type PerspectiveCamera,
  type Scene,
  type WebGLRenderer,
} from 'three';

const lights = new WeakSet<Object3D>();

export function emitLight(...sources: Object3D[]) {
  for (const item of sources) lights.add(item);
}

export function createBloom(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera) {
  const composer = new EffectComposer(renderer, {
    frameBufferType: renderer.extensions.has('EXT_color_buffer_float')
      ? HalfFloatType
      : UnsignedByteType,
  });
  const bloom = new SelectiveBloomEffect(scene, camera, {
    blendFunction: BlendFunction.ADD,
    luminanceThreshold: 0.085,
    luminanceSmoothing: 0.18,
    mipmapBlur: true,
    levels: 4,
    radius: 0.52,
    intensity: 1.46,
  });
  // 하늘과 길의 밝은 면은 제외하고 전투 신호의 깊이만 검사한다.
  bloom.ignoreBackground = true;
  scene.traverse((object) => {
    if (lights.has(object)) bloom.selection.add(object);
  });
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new EffectPass(camera, bloom, new FXAAEffect()));
  renderer.info.autoReset = false;
  return composer;
}
