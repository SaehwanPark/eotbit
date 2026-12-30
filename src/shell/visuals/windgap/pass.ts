import {
  Color,
  FogExp2,
  Group,
  type DirectionalLight,
  type HemisphereLight,
  type MeshStandardMaterial,
  type Plane,
  type Scene,
  type WebGLRenderer,
} from 'three';
import type { Field } from '../../../simulation/field/field';
import type { World } from '../../../simulation/worldRuntime';
import { loadModel } from '../model';
import { createSummit } from './summit';
import { inPass, north, south, viewOfPass } from './banks';
import { escarpment } from './escarpment';
import { bedrock, bindBorder, elevation } from './join';
import { lintel } from './lintel';
import { meadow } from './meadow';
import { marker } from './marker';
import { minerals, pavingMaps } from './mineral';
import { outcrops } from './outcrops';
import { reflections } from './reflections';
import { debris } from './remains';
import { strata } from './strata';
import { schist } from './schist';
import { ground } from './shelf';
import { stoneShadowLayer } from './instanceBatches';
import { weather } from './weather';

export async function createPass(
  scene: Scene,
  field: Field,
  renderer: WebGLRenderer,
  foreground: Plane,
) {
  const [front, stones, maps, eclipse] = await Promise.all([
    weather(renderer),
    minerals(),
    pavingMaps(),
    loadModel('eclipse'),
  ]);
  const entrance = await marker(stones, front.light, foreground);
  const gorge = escarpment(stones, field.terrain);
  const summit = createSummit(eclipse, field, front.light, stones, maps, gorge.air, foreground);
  const pieces = debris(field);
  const soil = ground(field.terrain, maps, front.light, pieces);
  const turf = meadow(field.terrain, pieces, front.light, soil);
  const rubble = [...pieces, ...soil.chips];
  const stone = strata(field.terrain, rubble);
  const pillars = outcrops(rubble, stones, front.light, foreground, gorge.air, stone.retained);
  pillars.add(schist(stone.geometry, maps, front.light, foreground, gorge.air));
  const crest = lintel(stones, front.light, foreground);
  const land = new Group();
  land.name = 'WindrisePass';
  land.add(soil.patch, pillars, turf.plants);
  const fade = { value: 0 };
  let skyFade = 0;
  const air = new Color(0x8295a3),
    day = new Color(0xfff3e7),
    sky = new Color(0xdcefff);
  const near = (z: number) => Math.max(north - z, z - south);
  // Only attach the replacement once every source has decoded.
  scene.add(front.shell, gorge.bank, land, summit.land);
  return {
    entrance,
    summit,
    get skyFade() {
      return skyFade;
    },
    stoneShadowLayer,
    crest,
    cast: soil.cast,
    fade,
    inPass,
    covers: (z: number, size = 1) => z >= north && z + size <= south,
    edge: (x: number, z: number, original: number) =>
      elevation(field.terrain, x, z, summit.underlay(x, z, original)),
    recede: (m: MeshStandardMaterial) => bedrock(m, fade),
    rim: (m: MeshStandardMaterial) => bindBorder(m, maps, fade),
    reflect: () => reflections(scene, front.light, fade),
    update(world: World, sun: DirectionalLight, hemi: HemisphereLight, clear: number) {
      fade.value = viewOfPass(world.z);
      const a = (skyFade = Math.max(fade.value, summit.update(world)));
      front.update(world.tick, a);
      gorge.update(world.tick, fade.value);
      land.visible = near(world.z) < 231;
      if (land.visible) {
        turf.update(world.tick);
        soil.update(world.tick);
      }
      // Use the same daylight cycle. Under the overcast the contribution
      // from the west is diffuse and the direct light comes from the east.
      if (scene.fog instanceof FogExp2) {
        scene.fog.color.setHex(0x4f718d).lerp(air, a);
        scene.fog.density = 0.0088 + a * 0.0044;
      }
      sun.color.setHex(0xfff0d8).lerp(day, a);
      hemi.color.setHex(0xc8ecff).lerp(sky, a);
      sun.position.x += 21 * a;
      sun.position.y -= 4 * a;
      sun.position.z -= 7 * a;
      sun.intensity += (1.594 + 0.535 * clear - sun.intensity) * a;
      hemi.intensity += (0.992 + 0.123 * clear - hemi.intensity) * a;
    },
  };
}
export type Pass = Awaited<ReturnType<typeof createPass>>;
