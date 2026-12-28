// Authoring poses for inspecting the delivered hinges against the Blender
// surfaces. The HP threshold below is a fixture. It is not a game recording.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { World } from '../../../../src/simulation/worldRuntime';
import { Controls, control } from '../../../../src/simulation/controls';
import { Bearing } from '../../../../src/shell/visuals/keeper/score';
import { place } from '../../../../src/shell/visuals/keeper/pose';

const bytes = readFileSync('public/assets/keeper.glb');
const model = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
const points = new Map<string, Vector3>();
for (const node of model.nodes) {
  const [x, y, z] = node.translation ?? [0, 0, 0];
  points.set(node.name, new Vector3(-x, z, y));
}

const path = '.playtest/rebuild/r5';
mkdirSync(path, { recursive: true });
let entered = 0;
let parried = Infinity;
const world = new World(
  2026,
  (event) => {
    if (event.type === 'BOSS_START') entered = event.tick;
    if (event.type === 'ENEMY_PARRIED') parried = event.tick;
  },
  'field',
);
const boss = world.field!.monolith;
world.x = boss.arena.x;
world.z = boss.arena.z + 10;
world.ground = boss.ground;
const input = new Controls(),
  motion = new Bearing();
const keys = [];
for (let at = 0; at < 715; at++) {
  if (at === 69 || at === 399) input.set(control.guard, true);
  if (at === 381 || at === 416) input.set(control.guard, false);
  if (at === parried + 20) boss.hp = Math.floor(boss.maxHp * 0.54);
  world.advance(input);
  const cue = motion.step(world);
  const age = world.tick - boss.patternClock.since;
  const fall = world.tick - parried;
  const peak =
    (boss.phase === 1 && [45, 272, 382, 393].includes(age)) ||
    (boss.phase === 2 && [160, 198].includes(age)) ||
    fall === 46;
  if (!peak && (fall < 0 || fall > 28) && (fall < 125 || fall > 151)) continue;
  const label = peak ? (fall === 46 ? 'fallen' : 'beat' + age) : 'drop' + fall;
  const offsets = Object.fromEntries(
    [...place(cue, points)].map(([name, mat]) => [name, mat.elements]),
  );
  keys.push({ label, cue, offsets });
}
if (!entered || !Number.isFinite(parried))
  throw new Error('Keeper did not enter and fall ' + entered + ' ' + parried);
const output = process.argv[2] ?? 'keys';
writeFileSync(path + '/' + output + '.json', JSON.stringify(keys), { flag: 'wx' });
process.stdout.write(
  JSON.stringify({
    entered,
    parried,
    keys: keys.filter((k) => !k.label.startsWith('drop')).map((k) => k.label),
  }),
);
