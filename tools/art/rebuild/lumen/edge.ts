import { Group, type Scene, type PerspectiveCamera, type Texture } from 'three';
import { World } from '../../../../src/simulation/worldRuntime';
import { Controls, control } from '../../../../src/simulation/controls';
import { windrise } from '../../../../src/shell/visuals/windrise/actor';
import { reflections } from '../../../../src/shell/visuals/windgap/reflections';
import { Receiver } from '../../../../src/shell/visuals/lumen/entry';
import { bladeWake } from '../../../../src/shell/visuals/lumen/cut';
import { raincut } from '../../../../src/shell/visuals/lumen/raincut';
import { scatter } from '../../../../src/shell/visuals/lumen/scatter';
import type { Radiance } from '../../../../src/shell/visuals/lumen/radiance';

export async function edge(
  scene: Scene,
  camera: PerspectiveCamera,
  sky: Texture,
  light: Radiance,
  kind: string,
  mode: string,
) {
  const actor = await windrise();
  const root = new Group();
  scene.add(actor.root, root);
  reflections(scene, sky, { value: 1 });
  light.bind(actor.root);
  const r = new Receiver(actor);
  const arc = bladeWake(root),
    dust = scatter(root),
    fall = raincut(root, light, dust);
  const w = new World(2026, () => {});
  const c = new Controls();
  const fan = kind === 'fan';
  if (fan) w.fighter.gauge = 100;
  w.z = -0.57;
  const stop = fan ? 27 : 86;
  for (let t = 1; t <= stop; t++) {
    c.set(control.switch, mode === 'black' && t === 2);
    c.set(control.melee, fan && t === 12);
    c.set(control.attack, !fan && [12, 40, 67].includes(t));
    w.advance(c);
    const training = w.z;
    w.z -= 185.23;
    const cooling = actor.update(w, true);
    r.update(w.facing);
    arc(w, r);
    fall.step(w, r, cooling);
    w.z = training;
  }
  const action = w.fighter.action;
  if (!fan && (action.kind !== 'ATTACK' || action.comboStep !== 3 || action.firstHit === null))
    throw Error('세 번째 접촉 누락 ' + action.kind);
  if (fan && action.kind !== 'RELEASE_MELEE') throw Error('해방 누락');
  console.info(action.kind, w.fighter.polarity, 'tip', r.tip.toArray());
  light.begin(r.centre);
  light.light(r.base, mode === 'black', 0.43, 0.125, r.tip);
  dust.begin(stop);
  fall.shine();
  dust.finish();
  if (fan) {
    camera.position.set(0.711, 2.683, -180.962);
    camera.lookAt(0.07, 1.026, -187.441);
  } else {
    camera.position.set(3.477, 1.795, -183.832);
    camera.lookAt(0.14, 0.87, -186.781);
  }
}
