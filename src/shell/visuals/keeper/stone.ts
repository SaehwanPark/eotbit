import { Matrix4, Vector3, type Group, type Object3D, type Scene } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import type { World } from '../../../simulation/worldRuntime';
import { loadModel } from '../model';
import { crown, fitFeet } from './crown';
import { inThree, place } from './pose';
import { Bearing, hasExpandedCrown } from './score';
import { aperture } from './light';
import { wake } from './wake';
import type { Pass } from '../windgap/pass';

function bind(root: Group) {
  const points = new Map<string, Vector3>();
  const links = new Map<string, { node: Object3D; rest: Matrix4 }>();
  for (const child of root.children) {
    const key = child.userData['gate_control'] ?? child.userData['gate_port'];
    if (typeof key !== 'string' || points.has(key))
      throw new Error('선돌지기 축 오류 ' + child.name);
    const { x, y, z } = child.position;
    points.set(key, new Vector3(-x, z, y));
    if (!child.userData['gate_control']) continue;
    child.updateMatrix();
    child.matrixAutoUpdate = false;
    links.set(key, { node: child, rest: child.matrix.clone() });
  }
  for (const k of ['Socket', 'Seal', 'Halo', 'BeamOrigin', 'FanOrigin', 'CrossEast', 'CrossWest']) {
    if (!points.has(k)) throw new Error('선돌지기 축 누락 ' + k);
  }
  if (links.size !== 13 || points.size !== 17) throw new Error('선돌지기 부품 누락');
  if (import.meta.env?.DEV) links.get('Socket')!.node.name = 'KeeperCore';
  return { points, links };
}

export async function keeper(scene: Scene, world: World) {
  const gltf = await loadModel('keeper', new GLTFLoader().setMeshoptDecoder(MeshoptDecoder));
  const root = gltf.scene;
  root.name = 'WindriseKeeper';
  const expanded = hasExpandedCrown(world);
  fitFeet(root, expanded);
  if (expanded) crown(root);
  const { points, links } = bind(root);
  const light = aperture(root, scene);
  const bearing = new Bearing();
  const streaks = wake(scene, root);
  const boss = world.field!.monolith;
  const ray = world.barrage.beams[0]!;
  let last = -Infinity;
  function update(cast?: Pass['cast']) {
    root.visible = !world.campaign!.data.bosses.monolith && Math.abs(world.z - boss.z) < 88;
    if (!root.visible) {
      cast?.(null, boss.ground, links);
      light(null);
      streaks(false);
      return;
    }
    if (last === world.tick) return;
    last = world.tick;
    const cue = bearing.step(world);
    const origin = cue.beam ? ray : boss;
    root.position.set(origin.x, boss.ground + 2.24, origin.z);
    root.rotation.y = -cue.angle;
    const poses = place(cue, points);
    for (const [key, link] of links) {
      link.node.matrix.copy(inThree(poses.get(key)!)).multiply(link.rest);
      link.node.matrixWorldNeedsUpdate = true;
    }
    cast?.(cue.cover, boss.ground, links);
    light(cue);
    streaks(cue.rushing && world.fighter.hp > 0);
  }
  update();
  scene.add(root);
  return update;
}
