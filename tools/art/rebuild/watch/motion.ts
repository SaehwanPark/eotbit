// Use the shipped rest joints for offline authoring. No camera or simulation override.
import { readFileSync, writeFileSync } from 'node:fs';
import { argv } from 'node:process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Bone, Group } from 'three';
import { Joints, vector } from '../../../../src/shell/visuals/watch/joints';
import { Steps } from '../../../../src/shell/visuals/watch/steps';
import { ibex } from '../../../../src/shell/visuals/watch/ibex';
import { warden, shaft } from '../../../../src/shell/visuals/watch/warden';

type Node = {
  name: string;
  translation?: number[];
  children?: number[];
  mesh?: number;
  rotation?: number[];
};
const file = readFileSync('public/assets/watch.glb');
const data = JSON.parse(file.toString('utf-8', 20, 20 + file.readUInt32LE(12))) as {
  nodes: Node[];
};
export function skeleton(name: string) {
  const base = data.nodes.find((x) => x.name === name)!;
  function joint(index: number) {
    const n = data.nodes[index]!;
    if (n.rotation) throw Error('Rest axes: ' + n.name);
    const b = new Bone();
    b.name = n.name;
    if (n.translation) b.position.fromArray(n.translation);
    n.children?.forEach((i) => b.add(joint(i)));
    return b;
  }
  const root = new Group();
  for (const k of base.children ?? []) if (data.nodes[k]?.mesh === undefined) root.add(joint(k));
  return new Joints(root);
}

export function watchMotion(body: 'Warden' | 'Ibex', age: number, speed = 0, footing = false) {
  const j = skeleton(body);
  const beast = body === 'Ibex';
  const g = new Steps(() => 0, beast);
  const pose = beast ? ibex : warden;
  const step = vector(0, 0, speed / 60);
  let toeError = 0;
  for (let t = 0; t <= age; t++) {
    g.move(step.clone().multiplyScalar(t), 0, step);
    pose(
      j,
      g,
      {
        wind: speed ? Infinity : t,
        time: t,
        charge: 0,
        hit: 0,
        rushing: false,
        stagger: 0,
        scan: 0,
      },
      footing && t >= 32,
      footing ? 'white' : 'black',
    );
    if (!speed) {
      for (const name of beast
        ? ['HindhoofL', 'HindhoofR', 'ForehoofL', 'ForehoofR']
        : ['FootL', 'FootR']) {
        const p = j.point(name);
        const d = p.y - j.rest(name).y;
        if ((t === 32 || (beast && name.startsWith('Hind'))) && Math.abs(d) > toeError)
          toeError = Math.abs(d);
      }
    }
  }
  let tip;
  if (!beast) {
    const grip = j.point('Blade');
    tip = grip
      .addScaledVector(shaft.clone().applyQuaternion(j.at('Blade').direction), 1.18)
      .toArray();
  }
  const bones = Object.fromEntries(
    Array.from(j.links, ([name, { bone }]) => [
      name,
      { pos: bone.position.toArray(), q: bone.quaternion.toArray() },
    ]),
  );
  return { body, age, bones, toeError, tip, suit: footing ? 'white' : 'black' };
}
if (argv[1] && fileURLToPath(import.meta.url) === resolve(argv[1]) && argv[2]) {
  const set = [
    watchMotion('Warden', 21),
    watchMotion('Warden', 32),
    watchMotion('Warden', 39),
    watchMotion('Ibex', 23),
    watchMotion('Ibex', 32),
    watchMotion('Ibex', 38, 4.8),
  ];
  const views = [
    [18, -47],
    [29, -47],
    [35, -47],
    [24, 140],
    [32, 140],
    [43, 140],
  ] as const;
  const footing = [
    [19, 0],
    [32, 0],
    [40, 0],
    [25, 71],
    [32, 71],
    [44, 71],
  ] as const;
  const brace = [
    [32, 29],
    [40, -27],
  ] as const;
  const poses =
    argv[3] === '--footing' || argv[3] === '--brace'
      ? (argv[3] === '--brace' ? brace : footing).map(([age, yaw]) => ({
          ...watchMotion('Warden', age, 0, true),
          yaw,
        }))
      : argv[3] === '--scarf'
        ? views.map(([age, yaw]) => ({
            ...watchMotion('Warden', age),
            yaw,
          }))
        : set;
  writeFileSync(argv[2], JSON.stringify(poses), { flag: 'wx' });
}
