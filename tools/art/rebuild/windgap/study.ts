// Static inspection only. No enemies, combat, events or saved game.
// Run with Vite at /tools/art/rebuild/windgap/study.html.
import {
  Color,
  DirectionalLight,
  FogExp2,
  HemisphereLight,
  PCFShadowMap,
  Plane,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from 'three';
import { createBloom } from '../../../../src/shell/engine/bloom';
import { Field } from '../../../../src/simulation/field/field';
import { outcrops } from '../../../../src/shell/visuals/windgap/outcrops';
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
  const z = where === 'road' ? -154 : where === 'entry' ? -121 : -185.68;
  sun.position.set(10, 15, z - 17);
  sun.target.position.set(0, 0, z);
  scene.add(sky, sun, sun.target);
  const { radius, lead, height, tilt, offset } = freeView;
  cam.position.set(offset, height + radius * Math.sin(tilt), z - lead + radius * Math.cos(tilt));
  cam.lookAt(offset, height, z - lead);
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
    const ridge = escarpment(stone);
    ridge.update(0);
    scene.add(ridge.bank);
    if (piece !== 'ridge') {
      const field = new Field(2026, 6);
      const pieces = piece === 'slate' ? [] : debris(field);
      const soil = ground(field.terrain, await pavingMaps(), front.light, pieces);
      scene.add(soil.patch);
      if (piece !== 'slate') {
        const above = new Plane(undefined, 800);
        const crest = lintel(stone, front.light, above);
        crest.position.z = -170;
        scene.add(outcrops([...pieces, ...soil.chips], stone, front.light, above), crest);
        if (piece === 'flora') scene.add(meadow(field.terrain, pieces, front.light, soil).plants);
      }
    }
  }
  const composer = createBloom(renderer, scene, cam);
  composer.setSize(1280, 720);
  composer.render(0);
  canvas.dataset['ready'] = '1';
}
void inspect();
