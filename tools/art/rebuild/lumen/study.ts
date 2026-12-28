// An isolated lighting study. No campaign, synthetic score or combat events.
import {
  Color,
  DirectionalLight,
  FogExp2,
  Group,
  HemisphereLight,
  PCFShadowMap,
  PerspectiveCamera,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three';
import { edge } from './edge';
import { rows } from './rows';
import { contact } from './contact';
import { createBloom } from '../../../../src/shell/engine/bloom';
import { Field } from '../../../../src/simulation/field/field';
import { ground } from '../../../../src/shell/visuals/windgap/shelf';
import { minerals, pavingMaps } from '../../../../src/shell/visuals/windgap/mineral';
import { escarpment } from '../../../../src/shell/visuals/windgap/escarpment';
import { weather } from '../../../../src/shell/visuals/windgap/weather';
import { Radiance } from '../../../../src/shell/visuals/lumen/radiance';
import { countdown } from '../../../../src/shell/visuals/lumen/countdown';
import { scatter } from '../../../../src/shell/visuals/lumen/scatter';
import { flight } from '../../../../src/shell/visuals/lumen/flight';
import { VERTICAL_FOV } from '../../../../src/simulation/cameraFrame';

function shapes(scene: Scene, lights: Radiance) {
  const body = flight(scene, 4, lights);
  body.reset();
  for (const [x, z, speed, dark] of [
    [-1.33, -188.21, 13, false],
    [1.33, -188.21, 19, true],
    [-4.61, -195, 13, true],
    [4.61, -195, 13, false],
  ] as const) {
    const velocity = new Vector3(Math.sign(x) * 0.51, 0.03, 0.771).setLength(speed);
    body.add({
      p: new Vector3(x, 1.1, z),
      velocity,
      dark,
      r: 0.36,
      travel: 3.48,
      load: Math.abs(x) < 2 ? 0.537 : 0,
      time: 4.373,
      focus: true,
    });
  }
  body.finish();
}

async function study() {
  const canvas = document.querySelector('canvas')!;
  canvas.onclick = () => {
    void canvas.requestPointerLock();
  };
  const renderer = new WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
  });
  renderer.setSize(1280, 720);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.localClippingEnabled = true;
  const camera = new PerspectiveCamera(VERTICAL_FOV, 16 / 9, 0.1, 240);
  const scene = new Scene();
  const sun = new DirectionalLight(0xfff3e7, 1.93);
  const sky = new HemisphereLight(0xdcefff, 0x8793ac, 1.04);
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
  sun.position.set(10, 15, -202);
  sun.target.position.set(0, 0, -185);
  scene.add(sun, sky, sun.target);
  camera.position.set(0, 1.87, -183.1);
  camera.lookAt(0, 0.493, -188.21);
  const front = await weather(renderer);
  front.update(0, 1);
  const field = new Field(2026, 6);
  const ridge = escarpment(await minerals(), field.terrain);
  ridge.update(0);
  scene.add(front.shell, ridge.bank);
  scene.environment = front.light;
  scene.environmentIntensity = 0.53;
  scene.background = new Color(0x506271);
  scene.fog = new FogExp2(0x8295a3, 0.0132);

  const soil = ground(field.terrain, await pavingMaps(), front.light, []);
  scene.add(soil.patch);
  const lights = new Radiance();
  lights.bind(soil.patch, true);
  lights.begin();
  const params = new URLSearchParams(location.search);
  const piece = params.get('piece') ?? 'flight';
  if (piece === 'flight') shapes(scene, lights);
  else if (piece === 'rows') await rows(scene, camera, lights, Number(params.get('where')));
  else if (piece === 'charge') {
    camera.position.set(0.71, 2.367, -185.252);
    camera.lookAt(0, 0.513, -192);
    const root = new Group();
    scene.add(root);
    const flecks = scatter(root);
    flecks.begin(14);
    countdown(
      root,
      lights,
      flecks,
    )({ x: 0, y: 0.069, z: -192, outer: 3.05, inner: 1.986, flash: false, elapsed: 14 });
    flecks.finish();
  } else if (piece === 'edge' || piece === 'fan')
    await edge(scene, camera, front.light, lights, piece, params.get('where') ?? 'white');
  else await contact(scene, camera, front.light, lights, piece, params.get('where') ?? 'side');
  const composer = createBloom(renderer, scene, camera);
  composer.setSize(1280, 720);
  composer.render(0);
  canvas.dataset['ready'] = '1';
}
void study();
