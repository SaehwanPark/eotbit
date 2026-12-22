import assert from 'node:assert/strict';
import { rows, type ShrineRow } from '../../../src/simulation/field/campaign';
import type { GameEvent } from '../../../src/simulation/worldRuntime';
import { fight } from './boss';
import { travel } from './encounter';
import { Pilot } from './pilot';

function rest(pilot: Pilot, upgrades: ShrineRow[]) {
  const { campaign } = pilot;
  pilot.act(12, [], ['interact']);
  assert(campaign.menu, '비석에 닿지 못했습니다.');
  for (const item of upgrades) {
    const id = rows.indexOf(item);
    while (campaign.cursor !== id) {
      const down = (id - campaign.cursor + rows.length) % rows.length;
      pilot.act(16, [], [down <= rows.length / 2 ? 'down' : 'up']);
    }
    pilot.act(36, [], ['confirm']);
  }
  pilot.act(15, [], ['close']);
  pilot.checkpoint(true);
}

function retry(pilot: Pilot) {
  assert.equal(pilot.world.fighter.hp, 0);
  pilot.act(1, [], ['restart']);
  pilot.checkpoint();
}

export function planJourney() {
  const pilot = new Pilot();
  const { field, world, campaign } = pilot;
  const { sites } = field.layout.graph;
  travel(pilot, 0, 1);
  travel(pilot, 1, 2);
  travel(pilot, 2, 3);
  pilot.walk(sites[3]!, 2);
  if (!fight(pilot, field.monolith, 'range')) {
    retry(pilot);
    travel(pilot, 0, 1);
    travel(pilot, 1, 3);
    pilot.walk(sites[3]!, 2);
    if (campaign.data.echo) pilot.walk(campaign.data.echo, 1);
    assert(fight(pilot, field.monolith, 'melee'), '모노리스 공략 실패');
  }

  pilot.walk(field.monolith.arena, 2);
  travel(pilot, 4, 5);
  rest(pilot, [
    'vit',
    'vit',
    'vit',
    'end',
    'end',
    'end',
    'res',
    'res',
    'res',
    'forgeWhite',
    'white',
  ]);
  travel(pilot, 5, 6);
  travel(pilot, 6, 7);
  travel(pilot, 7, 8);
  travel(pilot, 8, 9);
  rest(pilot, ['vit', 'end']);

  const attempts = [
    ['range', 12],
    ['melee', 12],
    ['kite', 12],
    ['parry', 12],
    ['counter', 12],
    ['counter', 8],
  ] as const;
  for (const [tactic, cadence] of attempts) {
    if (!world.fighter.hp) retry(pilot);
    if (fight(pilot, field.eclipse, tactic, cadence)) break;
  }
  const { clears, ending, bosses } = campaign.data;
  assert(
    clears === 1 && ending && bosses.eclipse && bosses.monolith,
    '엔딩에 도달하지 못했습니다.',
  );
  const count = (kind: GameEvent['type']) => pilot.events.filter((e) => e.type === kind).length;
  assert.equal(count('ARENA_CLEARED'), 8);
  assert.equal(count('FALLEN'), 6);
  assert.equal(count('ECHO_RECOVERED'), count('FALLEN'));
  assert(
    world.tick >= 15 * 3600 && world.tick <= 20 * 3600,
    '탐색 완주가 목표 시간대를 벗어났습니다.',
  );
  return { seed: world.seed, mode: world.mode, steps: pilot.steps };
}
