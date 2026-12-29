import { modelFiles } from '../../../../src/shell/visuals/modelCatalog';
// Authoring poses for inspecting the delivered hinges against the Blender
// surfaces. The HP threshold below is a fixture. It is not a game recording.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { newJourney } from '../../../../src/domain/progression/journey';
import { World } from '../../../../src/simulation/worldRuntime';
import { Controls, control } from '../../../../src/simulation/controls';
import { Bearing } from '../../../../src/shell/visuals/keeper/score';
import { place } from '../../../../src/shell/visuals/keeper/pose';

const bytes = readFileSync('public/assets/' + modelFiles.keeper);
const model = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
const points = new Map<string, Vector3>();
for (const node of model.nodes) {
  const [x, y, z] = node.translation ?? [0, 0, 0];
  points.set(node.name, new Vector3(-x, z, y));
}

const arrest = process.argv[3] === '--arrest';
const path = process.argv[4] ?? '.playtest/rebuild/r5';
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
  arrest ? { ...newJourney(2026), introSeen: true } : undefined,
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
    (arrest && boss.phase === 1 && [186, 249, 252, 354, 382, 384].includes(age)) ||
    (boss.phase === 2 && [160, 198].includes(age)) ||
    fall === 46;
  if (!peak && (fall < 0 || fall > (arrest ? 41 : 28)) && (fall < 125 || fall > 151)) continue;
  if (arrest && fall >= 0 && fall <= 40 && cue.arrest !== fall)
    throw Error('첫 돌격 체중 이탈 ' + fall);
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
