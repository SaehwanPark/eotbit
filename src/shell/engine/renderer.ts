import { VERTICAL_FOV } from '../../simulation/cameraFrame';
import {
  Color,
  DirectionalLight,
  FogExp2,
  HemisphereLight,
  PCFShadowMap,
  PerspectiveCamera,
  Plane,
  Scene,
  WebGLRenderer,
} from 'three';
import type { World } from '../../simulation/worldRuntime';
import { createHud } from '../ui/hud';
import { createDrone } from '../visuals/drone';
import { createShatter } from '../visuals/shatter';
import { createProjectiles } from '../visuals/projectileRenderer';
import { createTelegraphs } from '../visuals/telegraphs';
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
  renderer.localClippingEnabled = true;
  const { ground, ruins } = createCourt(world.seed);
  const foreground = new Plane();
  ruins.material.clippingPlanes = [foreground];
  const scene = new Scene();
  scene.background = new Color(0xb7cfd9);
  scene.fog = new FogExp2(0xadc6d5, 0.025);
  const camera = new PerspectiveCamera(VERTICAL_FOV, 1, 0.1, 180);
  const actor = createSwordsman();
  const drones = world.enemies.map(createDrone);
  for (const drone of drones) scene.add(drone.root);
  const hud = createHud(world);
  const shots = createProjectiles(scene, world.barrage.shots, world.releases.shots);
  const telegraphs = createTelegraphs(scene, world);
  const shatter = createShatter(scene, world.enemies.length);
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
  scene.add(new HemisphereLight(0xc8ecff, 0x8793ac, 1.67), sun, actor.root, ground);

  function render() {
    actor.update(world);
    shots();
    telegraphs();
    shatter.update(world.tick);
    for (const drone of drones) drone.update(world);
    positionCamera(camera, world);
    // 훈련장 가장자리에서 검사와 카메라 사이의 석주만 걷어낸다.
    foreground.normal.set(Math.sin(world.yaw), 0, -Math.cos(world.yaw));
    foreground.constant = 0.46 - foreground.normal.x * world.x - foreground.normal.z * world.z;
    renderer.render(scene, camera);
    hud(camera);
    return renderer.info.render.calls;
  }
  function resize() {
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    camera.aspect = width / height;
    world.view.aspect = camera.aspect;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.setSize(width, height, false);
    render();
  }

  window.addEventListener('resize', resize);
  resize();
  return { render, onEvent: shatter.onEvent };
}
