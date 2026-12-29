// Static inspection only. No enemies, combat, events or saved game.
// Run with Vite at /tools/art/rebuild/windgap/study.html.
import {
  Color,
  DirectionalLight,
  FogExp2,
  Group,
  HemisphereLight,
  PCFShadowMap,
  Plane,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from 'three';
import { Radiance } from '../../../../src/shell/visuals/lumen/radiance';
import { countdown } from '../../../../src/shell/visuals/lumen/countdown';
import { scatter } from '../../../../src/shell/visuals/lumen/scatter';
import { createBloom } from '../../../../src/shell/engine/bloom';
import { Field } from '../../../../src/simulation/field/field';
import { stoneShadowLayer } from '../../../../src/shell/visuals/windgap/instanceBatches';
import { outcrops } from '../../../../src/shell/visuals/windgap/outcrops';
import { marker } from '../../../../src/shell/visuals/windgap/marker';
import { lintel } from '../../../../src/shell/visuals/windgap/lintel';
import { meadow } from '../../../../src/shell/visuals/windgap/meadow';
import { debris } from '../../../../src/shell/visuals/windgap/remains';
import { ground } from '../../../../src/shell/visuals/windgap/shelf';
import { minerals, pavingMaps } from '../../../../src/shell/visuals/windgap/mineral';
import { escarpment } from '../../../../src/shell/visuals/windgap/escarpment';
import { weather } from '../../../../src/shell/visuals/windgap/weather';
import { VERTICAL_FOV, freeView } from '../../../../src/simulation/cameraFrame';

async function inspect() {
  const params = new URLSearchParams(location.search);
  const where = params.get('where') ?? 'axis';
  const piece = params.get('piece') ?? 'sky';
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
  const cam = new PerspectiveCamera(VERTICAL_FOV, 16 / 9, 0.1, 240);
  const scene = new Scene();
  const sun = new DirectionalLight(0xfff3e7, 1.93);
  const sky = new HemisphereLight(0xdcefff, 0x8793ac, 1.04);
  sun.castShadow = true;
  sun.shadow.camera.layers.enable(stoneShadowLayer);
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
  const views: Record<string, readonly [number, number, number]> = {
    start: [5, 6.73, 1.04],
    stele: [2.43, 6.73, 1.04],
    neck: [-20, 6.04, 0.87],
    volley: [-45, 8.6, 0.62],
    branch: [-66, 8.6, 0.62],
    between: [-88, 6.04, 0.87],
    entry: [-121, 8.6, 0.62],
    exit: [-135, 8.6, 0.62],
    lip: [-142, 8.6, 0.62],
    road: [-154, 6.04, 0.87],
    gate: [-170, 8.6, 0.62],
    threshold: [-171.5, 6.73, 1.04],
    axis: [-185.68, 8.6, 0.62],
    ray: [-185.05, 7.266, -1.11],
  };
  function compose(location: string) {
    const [z, radius, offset] = views[location] ?? [-185.68, freeView.radius, freeView.offset];
    const { lead, height } = freeView;
    const tilt = views[location] ? 0.168 : freeView.tilt;
    sun.position.set(10, 15, z - 17);
    sun.target.position.set(0, 0, z);
    cam.position.set(offset, height + radius * Math.sin(tilt), z - lead + radius * Math.cos(tilt));
    cam.lookAt(offset, height, z - lead);
    if (location === 'stele') cam.lookAt(-2.4, 1.21, 3);
  }
  compose(where);
  scene.add(sky, sun, sun.target);
  if (where === 'sky') cam.lookAt(0.62, 4, -196);
  if (where === 'ledge') cam.lookAt(13.21, 0.15, -195);
  if (where === 'gallery') cam.lookAt(-13.21, 0.15, -193);
  if (where === 'dial') {
    cam.position.set(-1.21, 2.341, -188.48);
    cam.lookAt(-0.186, 0.052, -191.56);
  }
  const front = await weather(renderer);
  front.update(0, 1);
  scene.add(front.shell);
  scene.environment = front.light;
  scene.environmentIntensity = 0.53;
  scene.background = new Color(0x506271);
  scene.fog = new FogExp2(0x8295a3, 0.0132);
  if (piece !== 'sky') {
    const stone = await minerals();
    const field = new Field(2026, 6);
    const ridge = escarpment(stone, field.terrain);
    ridge.update(0);
    scene.add(ridge.bank);
    if (piece !== 'ridge') {
      const pieces = piece === 'slate' ? [] : debris(field);
      const soil = ground(field.terrain, await pavingMaps(), front.light, pieces);
      scene.add(soil.patch);
      if (piece !== 'slate') {
        const above = new Plane(undefined, 800);
        const crest = lintel(stone, front.light, above);
        crest.position.z = -170;
        scene.add(
          outcrops([...pieces, ...soil.chips], stone, front.light, above, ridge.air),
          crest,
        );
        if (piece === 'marker') {
          const display = await marker(stone, front.light, above);
          display.glow.color.setHex(0x85ffff);
          const site = field.stones.find((s) => s.kind === 'entrance')!;
          display.root.position.set(site.x, field.terrain.getTerrainHeight(site.x, site.z), site.z);
          scene.add(display.root);
        }
        if (piece === 'flora' || piece === 'charge' || piece === 'marker')
          scene.add(meadow(field.terrain, pieces, front.light, soil).plants);
        if (piece === 'charge') {
          const ring = new Group();
          scene.add(ring);
          const light = new Radiance(),
            spray = scatter(ring);
          light.bind(soil.patch, true);
          light.begin();
          spray.begin(14);
          countdown(
            ring,
            light,
            spray,
          )({ x: 0, y: 0.069, z: -192, outer: 3.05, inner: 1.986, flash: false, elapsed: 14 });
          spray.finish();
        }
      }
    }
  }
  const composer = createBloom(renderer, scene, cam);
  composer.setSize(1280, 720);
  composer.render(0);
  canvas.dataset['ready'] = '1';
}
void inspect();
