import {
  Color,
  DirectionalLight,
  FogExp2,
  HemisphereLight,
  PCFShadowMap,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from 'three';
import type { World } from '../../simulation/worldRuntime';
import { createCourt } from '../visuals/stoneCourt';
import { createSwordsman } from '../visuals/swordsman';
import { positionCamera } from './cameraRig';

export function createView(canvas: HTMLCanvasElement, world: World) {
  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  scene.background = new Color(0xb7cfd9);
  scene.fog = new FogExp2(0xadc6d5, 0.025);
  const camera = new PerspectiveCamera(49, 1, 0.1, 180);
  const actor = createSwordsman();
  const sun = new DirectionalLight(0xfff0d8, 2.25);
  sun.position.set(-11, 19, -10);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -19,
    right: 19,
    top: 19,
    bottom: -19,
    near: 0.5,
    far: 55,
  });
  sun.shadow.normalBias = 0.023;
  sun.shadow.mapSize.set(1536, 1536);
  scene.add(
    new HemisphereLight(0xc8ecff, 0x8793ac, 1.67),
    sun,
    actor.root,
    createCourt(world.seed),
  );

  function render() {
    actor.update(world);
    positionCamera(camera, world);
    renderer.render(scene, camera);
  }
  function resize() {
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.setSize(width, height, false);
    render();
  }

  window.addEventListener('resize', resize);
  resize();
  return render;
}
