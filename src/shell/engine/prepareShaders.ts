import type { EffectComposer } from 'postprocessing';
import {
  Color,
  Mesh,
  Scene,
  type BufferGeometry,
  type Camera,
  type InstancedMesh,
  type Object3D,
  type WebGLRenderer,
} from 'three';

const white = new Color();

// Three creates the color buffer lazily. Use the same shader for the
// empty pool and the first live instance. The pool still owns its count.
export function prepareInstanceColor(mesh: InstancedMesh) {
  if (!mesh.instanceColor && mesh.instanceMatrix.count > 0) mesh.setColorAt(0, white);
}

export async function compileSurfaces(
  renderer: WebGLRenderer,
  scene: Scene,
  camera: Camera,
  composer: EffectComposer,
) {
  const target = renderer.getRenderTarget();
  // Compile with the real lights, fog and reflections. Keep the light
  // state from compile() separate from the first shadow pass, which
  // normally starts just after the light-free bloom depth pass.
  const lighting = new Scene();
  lighting.environment = scene.environment;
  lighting.fog = scene.fog;
  try {
    renderer.setRenderTarget(composer.inputBuffer);
    await renderer.compileAsync(scene, camera, lighting);
  } finally {
    renderer.setRenderTarget(target);
  }
}

// compileAsync links surface programs. Three only checks the results on
// first use, and chooses the actual shadow and bloom overrides at draw
// time. Exercise those paths once offscreen while the loading UI is up.
// No game step, actor update, frame sample or canvas presentation.
export function preparePasses(
  renderer: Pick<WebGLRenderer, 'getRenderTarget' | 'setRenderTarget' | 'sortObjects'>,
  scene: Scene,
  composer: Pick<EffectComposer, 'passes' | 'render'>,
) {
  const outputs = composer.passes.filter((pass) => pass.renderToScreen);
  const target = renderer.getRenderTarget();
  const sort = renderer.sortObjects;
  const hidden: Object3D[] = [];
  const culled: Mesh[] = [];
  const ranges = new Map<BufferGeometry, number>();
  const callbacks = new Map<Mesh, Object3D['onBeforeShadow']>();
  try {
    for (const output of outputs) output.renderToScreen = false;
    // Sorting would cache the empty bounding spheres of trails before
    // their first pose, changing the eventual transparent draw order.
    renderer.sortObjects = false;
    scene.traverse((object) => {
      if (!object.visible) {
        hidden.push(object);
        object.visible = true;
      }
      if (!(object instanceof Mesh)) return;
      if (object.frustumCulled) {
        culled.push(object);
        object.frustumCulled = false;
      }
      // Suppress ordinary draws once per shared geometry. BatchedMesh
      // uses separate multi-draw ranges and can still write depth.
      const geometry = object.geometry;
      if (!ranges.has(geometry)) {
        ranges.set(geometry, geometry.drawRange.count);
        geometry.drawRange.count = 0;
      }
      if (object.castShadow) {
        // Three reuses a depth material across casters with different
        // sides and maps. Check each combination even when adjacent.
        const before = object.onBeforeShadow;
        callbacks.set(object, before);
        object.onBeforeShadow = (...args) => {
          before.apply(object, args);
          const depth = args[5];
          depth.needsUpdate = true;
        };
      }
    });
    composer.render(0);
  } finally {
    for (const [object, before] of callbacks) object.onBeforeShadow = before;
    for (const [geometry, count] of ranges) geometry.drawRange.count = count;
    for (const mesh of culled) mesh.frustumCulled = true;
    for (const object of hidden) object.visible = false;
    renderer.sortObjects = sort;
    for (const output of outputs) output.renderToScreen = true;
    renderer.setRenderTarget(target);
  }
}
