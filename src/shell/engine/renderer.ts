import { loadArmorKit } from '../visuals/armorKit';
import { inspectFrame } from './inspectFrame';
import { counterOrbs } from '../visuals/counterOrbs';
import { morning } from '../visuals/morning';
import { mineLight } from '../visuals/field/gorge';
import { footDust } from '../visuals/footDust';
import { createBloom } from './bloom';
import { createEclipse } from '../visuals/field/eclipse';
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
import type { GameEvent, World } from '../../simulation/worldRuntime';
import { createHud } from '../ui/hud';
import type { ScenePart } from '../ui/loading';
import { createWalkers } from '../visuals/walkers';
import { createDrones } from '../visuals/drone';
import { createShatter } from '../visuals/shatter';
import { createContact } from '../visuals/contact';
import { createProjectileEvade } from '../visuals/projectileEvade';
import { createProjectiles } from '../visuals/projectileRenderer';
import { createShotTrails } from '../visuals/shotTrails';
import { createWetReflection } from '../visuals/wetReflection';
import { createTelegraphs } from '../visuals/telegraphs';
import { createCourt } from '../visuals/stoneCourt';
import { createLandscape } from '../visuals/field/landscape';
import { createShrines } from '../visuals/field/shrines';
import { createMonolith } from '../visuals/field/monolith';
import { createSwordsman } from '../visuals/swordsman';
import { positionCamera } from './cameraRig';
import { sunsetShot } from './sunsetShot';

export async function createView(
  canvas: HTMLCanvasElement,
  world: World,
  quality: 'high' | 'low',
  completed: (part: ScenePart) => void,
) {
  canvas.dataset['quality'] = quality;
  const renderer = new WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.localClippingEnabled = true;
  completed('그래픽');
  const foreground = new Plane();
  const scene = new Scene();
  scene.background = new Color(0xb7cfd9);
  scene.fog = new FogExp2(0xadc6d5, 0.025);
  const first = world.field?.layout.stageId === 1;
  const debut = first
    ? import('../visuals/windrise/actor')
        .then((m) => m.windrise())
        .catch((error: unknown) => {
          console.warn('[model] 바람마루 모델을 읽지 못해 기본 검사를 사용합니다.', error);
          return null;
        })
    : null;
  const gate = first
    ? import('../visuals/keeper/stone')
        .then((m) => m.keeper(scene, world))
        .catch((error: unknown) => {
          console.warn('[model] keeper.glb를 읽지 못해 기본 선돌지기를 사용합니다.', error);
          return null;
        })
    : null;
  const kit = first ? null : loadArmorKit();
  const field = world.field;
  const pass =
    field && first && field.layout.generatorVersion === 6
      ? await import('../visuals/windgap/pass')
          .then((m) => m.createPass(scene, field, renderer, foreground))
          .catch((error: unknown) => {
            console.warn('[model] 바람마루 골짜기를 읽지 못해 기본 필드를 사용합니다.', error);
            return null;
          })
      : null;
  const landscape = field ? await createLandscape(scene, field, foreground, pass) : null;
  const shrines = world.field ? createShrines(scene, world, foreground, pass?.entrance) : null;
  const keeper = await gate;
  const stones = keeper ? () => keeper(pass?.cast) : null;
  const monolith = stones ?? (world.field ? createMonolith(scene, world) : null);
  const eclipse = world.field ? createEclipse(scene, world) : null;
  if (!world.field) {
    const { ground, ruins } = createCourt(world.seed);
    ruins.material.clippingPlanes = [foreground];
    scene.add(ground);
    // 장식이 누락되어도 원래 바닥과 판정은 유지한다.
    try {
      const { placeSlab } = await import('../visuals/slab');
      await placeSlab(scene, renderer);
    } catch (error) {
      console.warn('[model] slab.glb 훈련장 기본 바닥을 사용합니다.', error);
    }
  }
  completed('지형');
  const camera = new PerspectiveCamera(
    VERTICAL_FOV,
    1,
    0.1,
    world.field?.layout.generatorVersion === 6 ? 240 : 180,
  );
  const wind = await debut;
  const actor = wind ?? createSwordsman(await (kit ?? loadArmorKit()));
  if (import.meta.env?.DEV && world.field?.rift) actor.root.name = 'RiftActor';
  completed('검사');
  const watch =
    pass && field
      ? await import('../visuals/watch/post')
          .then((m) => m.createWatch(scene, world, field))
          .catch((error: unknown) => {
            console.warn('[model] watch.glb를 읽지 못해 기본 수비자를 사용합니다.', error);
            return null;
          })
      : null;
  const walkers = createWalkers(scene, world, watch);
  const drones = await createDrones(scene, world, watch);
  const hud = createHud(world, drones.centers);
  const shots = createProjectiles(
    scene,
    world.barrage.shots,
    world.releases.shots,
    world.field?.snow ? 'snow' : world.field?.layout.stageId === 1 ? 'highland' : 'plain',
    drones.fanTravel,
  );
  const trails = createShotTrails(scene, world);
  const evade = createProjectileEvade(scene, world);
  const wetReflection =
    !world.field || world.field.layout.stageId === 1
      ? createWetReflection(scene, world, actor.beam, camera)
      : null;
  const counters = counterOrbs(scene, world, camera);
  const telegraphs = createTelegraphs(scene, world, !!stones, watch);
  const shatter = createShatter(scene, world.enemies.length);
  const dust = footDust(scene, world);
  const contact = createContact(scene, world);
  completed('적과 탄막');
  const sun = new DirectionalLight(0xfff0d8, 2.25);
  sun.position.set(-11, 19, -10);
  sun.castShadow = true;
  if (pass) sun.shadow.camera.layers.enable(pass.stoneShadowLayer);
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
  const skyLight = new HemisphereLight(0xc8ecff, 0x8793ac, 1.67);
  scene.add(skyLight, sun, sun.target, actor.root);
  pass?.reflect();
  const lumen =
    wind && pass && stones
      ? (await import('../visuals/lumen/scene')).illumination(scene, world, wind, watch)
      : null;
  const inPass = () => !!lumen && !!pass?.inPass(world.z);
  const mine = world.field && [3, 7].includes(world.field.layout.stageId) ? mineLight(scene) : null;
  // 낮은 품질에서도 같은 해상도와 그림자를 쓴다. 판정 단서가 있는 메시까지 빼지 않는다.
  const composer = quality === 'low' ? null : createBloom(renderer, scene, camera);
  if (watch) {
    const target = renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(composer?.inputBuffer ?? null);
      await watch.prepare(renderer, camera);
    } finally {
      renderer.setRenderTarget(target);
    }
  }
  renderer.info.autoReset = false;

  let sunset: ReturnType<typeof sunsetShot> | undefined;
  let closing: ReturnType<typeof morning> | undefined;
  function render(cloudOffset = 0) {
    // 일몰 이후 별도 장면으로 넘어가도 호출 수는 한 프레임 단위다.
    renderer.info.reset();
    if (world.campaign?.finaleAt != null) {
      closing ??= morning();
      closing(renderer, camera.aspect, world.tick - world.campaign.finaleAt);
      hud.render(camera);
      return renderer.info.render.calls;
    }
    if (landscape) {
      // 얇은 구름의 그림자가 능선을 통과한다. 같은 위치에서 900틱 후에는 명암이 반전된다.
      const cloud =
        0.5 +
        0.5 *
          Math.cos(
            Math.PI * 2 * ((world.tick + cloudOffset) / 1800 + world.z / 200 + world.x / 98),
          );
      const c = world.campaign;
      const light =
        c?.data.stageId === 1 && c.data.bosses.eclipse
          ? Math.min(1, (world.tick - c.victoryAt) / 30)
          : 0;
      const clear = cloud + (1 - cloud) * light;
      sun.intensity = 0.48 + clear * 2.18;
      skyLight.intensity = 0.91 + 0.48 * clear;
      scene.backgroundIntensity = 0.22 + 0.28 * clear;
      sun.position.set(world.x - 11, world.ground + 19, world.z - 10);
      sun.target.position.set(world.x, world.ground, world.z);
      if (mine) {
        const factor = mine(world);
        sun.intensity *= factor;
        skyLight.intensity *= factor;
        scene.backgroundIntensity *= factor;
      }
      pass?.update(world, sun, skyLight, clear);
      landscape(world);
      shrines?.();
      monolith?.();
      eclipse?.();
    }
    const lit = inPass();
    dust.update(lit);
    shots(lit);
    trails(lit);
    evade.update();
    counters(lit);
    const cue = telegraphs(lit);
    shatter.update(world.tick, lit);
    walkers();
    drones.update();
    const sunsetAt = world.campaign?.sunsetAt;
    if (sunset && sunsetAt != null) sunset(camera, actor.root, world.tick - sunsetAt);
    else positionCamera(camera, world);
    wetReflection?.(lit);
    contact.update(camera, lit);
    lumen?.draw(camera, lit, cue);
    // 검사와 카메라 사이의 석주만 걷어낸다.
    foreground.normal.set(Math.sin(world.yaw), 0, -Math.cos(world.yaw));
    foreground.constant = 0.46 - foreground.normal.x * world.x - foreground.normal.z * world.z;
    if (composer) composer.render(0);
    else renderer.render(scene, camera);
    hud.render(camera);
    return renderer.info.render.calls;
  }
  function resize() {
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    camera.aspect = width / height;
    world.view.aspect = camera.aspect;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    if (composer) composer.setSize(width, height, false);
    else renderer.setSize(width, height, false);
    render();
  }

  window.addEventListener('resize', resize);
  completed('조명');
  const initial = actor.update(world, inPass());
  lumen?.step(inPass(), initial);
  resize();
  return {
    // 고정 틱마다 자세를 한 번만 계산한다. 프레임을 건너뛰어도 검 끝의 경로가 이어진다.
    updateActor: () => {
      stones?.();
      watch?.step();
      const lit = inPass();
      const cooling = actor.update(world, lit);
      lumen?.step(lit, cooling);
      const toe = wind?.contact();
      if (toe) dust.contact(world.tick, toe);
      return cooling;
    },
    render,
    inspect: import.meta.env.DEV
      ? () =>
          inspectFrame(world, scene, camera, actor.blade, actor.beam.scale.y, canvas, wind?.probe)
      : undefined,
    memory: renderer.info.memory,
    onEvent(event: GameEvent) {
      if (event.type === 'BOSS_DEFEATED' && world.campaign?.sunsetAt === event.tick)
        sunset = sunsetShot(world);
      hud.onEvent?.(event);
      drones.onEvent(event);
      shatter.onEvent(event);
      contact.onEvent(event);
      lumen?.onEvent(event, inPass());
      evade.onEvent(event);
      if (event.type === 'FOOTFALL') wind?.footfall(event.tick);
      if (event.type === 'HIT' && event.shot) wind?.struck(world, event.shot);
      dust.onEvent(event);
    },
  };
}
