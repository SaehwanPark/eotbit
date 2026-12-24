import assert from 'node:assert/strict';
import { farStone, handle, mirrors, shrine, type Seal } from '../../../src/domain/world/snow';
import type { Polarity } from '../../../src/domain/combat/polarity';
import { Pilot } from './pilot';
import { fight } from './boss';
import { travel } from './encounter';
import { sceneJourney } from '../../../src/app/playScenes';

export const orders: Seal[][] = [
  ['reflection', 'switch', 'chime'],
  ['reflection', 'chime', 'switch'],
  ['switch', 'reflection', 'chime'],
  ['switch', 'chime', 'reflection'],
  ['chime', 'switch', 'reflection'],
  ['chime', 'reflection', 'switch'],
];

export function snow(p: Pilot, index: number, emptyRooms = false) {
  const { field, campaign, world } = p;
  const hub = field.monolith.arena;
  const walk = (x: number, z: number) => p.walk({ x, z }, 0.45);
  const use = () => {
    p.act(18, [], ['interact']);
    p.checkpoint(true);
  };
  function color(polarity: Polarity) {
    if (world.fighter.polarity !== polarity) p.act(24, [], ['switch']);
    assert.equal(world.fighter.polarity, polarity);
  }
  walk(0, -54);
  for (const [i, seal] of orders[index]!.entries()) {
    if (emptyRooms) assert.equal(world.fighter.gauge, 0);
    const entered = world.tick;
    p.act(16);
    if (seal === 'reflection') {
      p.walk(handle, 1);
      p.walk(mirrors[0], 1.6);
      use();
      use();
      p.walk(handle, 1.6);
      use();
      assert.deepEqual(field.snow!.turns, [0, 0]);
      p.walk(mirrors[0], 1.6);
      use();
      p.walk(mirrors[1], 1.6);
      use();
      p.walk(handle, 0.5);
    } else if (seal === 'switch') {
      color('white');
      walk(40, -54);
      if (index % 2) {
        walk(49, -54);
        color('black');
        p.act(36);
        assert(world.x < 42 && !world.fighter.airborne);
        p.checkpoint(true);
        color('white');
      }
      walk(60, -54);
      p.checkpoint(true);
      color('black');
      p.walk(farStone, 1.6);
      color('white');
      use();
      color('black');
      walk(60, -54);
      color('white');
      walk(37, -54);
    } else {
      walk(0, 0);
      p.walk(shrine, 1.6);
      color('white');
      use();
      use();
      assert.equal(field.snow!.note, 0);
      for (const c of ['white', 'black', 'white'] as const) {
        color(c);
        use();
      }
      walk(0, 0);
    }
    if (emptyRooms) assert.equal(world.fighter.gauge, 0);
    p.chambers[seal] = world.tick - entered;
    assert.deepEqual(campaign.data.seals, orders[index]!.slice(0, i + 1));
    if (i === 1) {
      assert(fight(p, field.monolith, 'melee', p.policy?.bossCadence ?? 8), '서리종');
      p.walk(hub, 1);
      walk(0, -114);
      p.act(105, ['forward']);
      assert(world.z >= -118 && !world.fighter.airborne);
      if (emptyRooms) {
        p.walk(field.stones[1]!, 2);
        p.act(1, [], ['interact']);
        assert(campaign.menu);
        p.act(1, [], ['close']);
      }
      p.checkpoint(true);
    }
    p.walk(hub, 0.6);
  }
  assert.equal(p.events.filter((e) => e.type === 'BOSS_DEFEATED').length, 1);
  travel(p, 4, 5);
}

export function chambers(index: number) {
  const start = sceneJourney('snow', 2026)!;
  const p = new Pilot(start);
  p.act(1);
  snow(p, index, true);
  p.checkpoint(true);
  return {
    seed: 2026,
    mode: 'field',
    scene: 'snow',
    steps: [
      ...p.steps,
      {
        reload: true,
        ticks: 1,
        capture: true,
        expect: {
          journey: { stageId: 4, seals: orders[index], bosses: { monolith: true, eclipse: false } },
        },
      },
    ],
  };
}
