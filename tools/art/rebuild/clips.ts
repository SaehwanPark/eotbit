// Only the drawing is baked. These short authoring takes run the normal
// simulation and share the live posing code, including its contact surfaces.
import { writeFileSync, mkdirSync } from 'node:fs';
import { Matrix4 } from 'three';
import { World } from '../../../src/simulation/worldRuntime';
import { Controls, control } from '../../../src/simulation/controls';
import { FIXED_DT, HZ } from '../../../src/simulation/fixedLoop';
import { seconds } from '../../../src/domain/shared/units';
import { WindMotion } from '../../../src/shell/visuals/windrise/motion';

type Take = {
  name: string;
  end: number;
  keys: [number, keyof typeof control, number][];
  contact?: (w: World) => void;
};

function crossing(w: World) {
  const tick = w.tick;
  if (tick >= 21 && tick <= 59) {
    w.defend(
      {
        kind: 'beam',
        damagePerSecond: 42,
        dt: seconds(FIXED_DT),
        polarity: 'black',
        contact:
          tick === 21
            ? { kind: 'entry' }
            : { kind: 'sustain', sincePerfect: seconds((tick - 21) / HZ) },
      },
      0,
      -1,
    );
  }
  if (tick === 71 || tick === 86 || tick === 99)
    w.defend({ kind: 'projectile', damage: 10, polarity: 'white' }, 0.3, -0.8);
  if (tick === 172) w.defend({ kind: 'slash', damage: 12 }, -0.88, -0.75);
}

const takes: Take[] = [
  { name: '01 Footing', end: 76, keys: [[5, 'forward', 51]] },
  {
    name: '02 Rush and turn',
    end: 113,
    keys: [
      [3, 'forward', 60],
      [3, 'dodge', 93],
      [60, 'back', 93],
    ],
  },
  {
    name: '03 Three cuts',
    end: 116,
    keys: [
      [6, 'attack', 8],
      [30, 'attack', 32],
      [56, 'attack', 58],
    ],
  },
  {
    name: '04 Change and brace',
    end: 201,
    keys: [
      [4, 'switch', 6],
      [15, 'guard', 101],
    ],
    contact: crossing,
  },
  {
    name: '05 Jump and plant',
    end: 72,
    keys: [
      [4, 'forward', 47],
      [15, 'jump', 17],
    ],
  },
  {
    name: '06 Plunge',
    end: 86,
    keys: [
      [3, 'forward', 62],
      [20, 'jump', 22],
      [36, 'attack', 38],
    ],
  },
  {
    name: '07 Arrested landing',
    end: 67,
    keys: [
      [3, 'jump', 5],
      [38, 'attack', 40],
    ],
  },
  {
    name: '08 Fall',
    end: 98,
    keys: [],
    contact: (w) => {
      if (w.tick === 8) {
        w.defend({ kind: 'slash', damage: 500 }, 0.44, -0.92);
        if (w.fighter.hp <= 0) w.fighter.fall();
      }
    },
  },
  {
    name: '09 Release',
    end: 94,
    keys: [
      [5, 'ranged', 7],
      [34, 'melee', 36],
    ],
    contact: (w) => {
      if (w.tick === 3 || w.tick === 32) w.fighter.storeCharge(w.fighter.polarity, 100);
    },
  },
];

function bake(take: Take) {
  const markers: { at: number; label: string }[] = [];
  const motion = new WindMotion(),
    input = new Controls();
  const world = new World(
    0,
    (e) => {
      if (e.type === 'FOOTFALL') motion.footfall(e.tick);
      if (
        e.type === 'FOOTFALL' ||
        e.type === 'LAND' ||
        e.type === 'JUMP' ||
        e.type === 'POLARITY_SWITCHED' ||
        e.type === 'SLASH' ||
        e.type === 'FIRE_HOMING_BARRAGE' ||
        e.type === 'ATTACK_START' ||
        e.type === 'GUARD_START' ||
        e.type === 'GUARD_BREAK' ||
        e.type === 'PIERCE' ||
        e.type === 'HIT' ||
        e.type === 'BLADE_DROP' ||
        e.type === 'DODGE' ||
        e.type === 'PERFECT_BEAM'
      ) {
        markers.push({ at: e.tick, label: e.type });
      }
    },
    'field',
  );
  const { x, z, ground } = world;
  const frames = [];
  for (let i = 0; i <= take.end; i++) {
    if (i) {
      for (const [a, key, b] of take.keys) {
        if (i === a || i === b) input.set(control[key], i === a);
      }
      world.advance(input);
      take.contact?.(world);
    }
    const { pose, face, frames: deformation, slack, cooling } = motion.step(world);
    if (slack.some((v) => v > 0.0001)) throw Error(take.name + ' disconnected at ' + i);
    if (cooling) markers.push({ at: i, label: 'Brake' });
    const root = new Matrix4()
      .makeRotationZ(-face)
      .setPosition(x - world.x, world.z - z, world.ground - ground);
    const joints = Object.fromEntries([...deformation].map(([key, m]) => [key, m.elements]));
    if (!Object.values(joints).every((m) => m.every(Number.isFinite)))
      throw Error(take.name + ' invalid at ' + i);
    frames.push({
      joints,
      root: root.elements,
      night: world.fighter.polarity === 'black' ? 1 : 0,
      power: pose.power,
    });
  }
  console.log(take.name, markers.map((m) => m.at + ' ' + m.label).join('  '));
  return { name: take.name, frames, markers };
}

const directory = process.env['WINDRISE_WORK'] ?? '.playtest/rebuild/r4';
mkdirSync(directory, { recursive: true });
writeFileSync(directory + '/keys.json', JSON.stringify({ hz: HZ, takes: takes.map(bake) }));
