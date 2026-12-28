import { Group, type Scene, type PerspectiveCamera, type Texture } from 'three';
import { World } from '../../../../src/simulation/worldRuntime';
import { Controls, control } from '../../../../src/simulation/controls';
import { windrise } from '../../../../src/shell/visuals/windrise/actor';
import { reflections } from '../../../../src/shell/visuals/windgap/reflections';
import { Receiver } from '../../../../src/shell/visuals/lumen/entry';
import { column } from '../../../../src/shell/visuals/lumen/column';
import { guard } from '../../../../src/shell/visuals/lumen/guard';
import { scatter } from '../../../../src/shell/visuals/lumen/scatter';
import type { Radiance } from '../../../../src/shell/visuals/lumen/radiance';

// A side view of a single laboratory cast. The full route and game
// camera have their own review. No save, scene editor or debug input.
export async function contact(
  scene: Scene,
  camera: PerspectiveCamera,
  sky: Texture,
  light: Radiance,
  mode: string,
  where: string,
) {
  const actor = await windrise();
  const root = new Group();
  scene.add(actor.root, root);
  reflections(scene, sky, { value: 1 });
  light.bind(actor.root);
  const r = new Receiver(actor);
  const ray = column(root, light),
    glass = guard(root),
    drops = scatter(root);
  const w = new World(2026, () => {});
  const beam = w.barrage.beams[0]!;
  const c = new Controls();
  const blocking = mode === 'bar' || mode === 'pierce';
  const night = mode === 'pierce';
  beam.aim(w, w.x, w.z - 7.3, Math.PI, night ? 'black' : 'white', 132);
  for (let t = 1; t <= beam.firesAt + 8; t++) {
    if (blocking && t === beam.firesAt - 11) c.set(control.guard, true);
    w.advance(c);
    if (t >= beam.firesAt - 14) actor.update(w);
  }
  const move = -185.8 - w.z;
  actor.root.position.z += move;
  actor.root.updateMatrixWorld(true);
  beam.z += move;
  beam.endZ += move;
  r.update(w.facing);
  light.begin(r.centre);
  const cast = ray.aim(beam, w.tick, 2.24, r);
  ray.shine(r);
  if (!cast?.touching || blocking !== (cast.guard || beam.contact === 'PIERCE'))
    throw Error('정적 접촉 누락 ' + beam.contact);
  if (!cast.guard && !r.onPlate) throw Error('흉갑 접점 누락');
  console.info(
    beam.contact,
    'plate',
    r.onPlate,
    'rib',
    r.centre.toArray(),
    'landing',
    cast.end.toArray(),
    'edge',
    r.metal.toArray(),
  );
  glass(w.tick, r, false, blocking, false, cast.guard, night, 8, cast.end);
  drops.shed(cast.end, cast.sourceSide, w.tick - 6, 31, night ? 'black' : 'ice', 1.04);
  drops.shed(cast.end, cast.sourceSide, w.tick - 2, 14, 'gold');
  drops.begin(w.tick);
  drops.flare(cast.end, cast.guard ? 'ice' : 'gold', 0.431, 1.38);
  drops.finish();
  if (where === 'rear') {
    camera.position.set(0.914, 2.371, -181.53);
    camera.lookAt(0.32, 1.11, -187.36);
  } else if (where === 'plate') {
    camera.position.set(-2.72, 1.261, -188.782);
    camera.lookAt(0, 1.139, -186.34);
  } else {
    camera.position.set(-3.628, 1.318, -187.275);
    camera.lookAt(0, 1.217, -186.338);
  }
}
