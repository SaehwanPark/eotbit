import assert from 'node:assert/strict';
import { rows, type ShrineRow } from '../../../src/simulation/field/campaign';
import type { GameEvent } from '../../../src/simulation/worldRuntime';
import { fight } from './boss';
import { travel } from './encounter';
import { Pilot } from './pilot';

export function rest(pilot: Pilot, upgrades: ShrineRow[]) {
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

export function retry(pilot: Pilot) {
  assert.equal(pilot.world.fighter.hp, 0);
  pilot.act(1, [], ['restart']);
  pilot.checkpoint();
}

export function reachMidpoint(optional: boolean, seed?: number, skip = false) {
  const pilot = new Pilot(seed);
  const { field, campaign } = pilot;
  const { sites } = field.layout.graph;
  travel(pilot, 0, 1, skip);
  if (optional) {
    travel(pilot, 1, 2, skip);
    travel(pilot, 2, 3, skip);
  } else travel(pilot, 1, 3, skip);
  pilot.walk(sites[3]!, 2);
  travel(pilot, 3, 4, skip);
  if (!fight(pilot, field.monolith, 'range')) {
    retry(pilot);
    travel(pilot, 0, 1, skip);
    travel(pilot, 1, 3, skip);
    pilot.walk(sites[3]!, 2);
    travel(pilot, 3, 4, skip);
    if (campaign.data.echo) pilot.walk(campaign.data.echo, 1);
    assert(fight(pilot, field.monolith, 'melee'), '모노리스 공략 실패');
  }

  pilot.walk(field.monolith.arena, 2);
  travel(pilot, 4, 5, skip);
  rest(pilot, [
    'vit',
    'vit',
    'vit',
    'vit',
    'vit',
    'end',
    'res',
    'res',
    'res',
    'forgeWhite',
    'white',
  ]);
  return pilot;
}

export function climb(pilot: Pilot, optional: boolean, skip = false) {
  travel(pilot, 5, 6, skip);
  if (optional) {
    travel(pilot, 6, 7, skip);
    travel(pilot, 7, 8, skip);
  } else travel(pilot, 6, 8, skip);
  travel(pilot, 8, 9, skip);
}

export function reachThreshold(optional: boolean, seed?: number, skip = false) {
  const pilot = reachMidpoint(optional, seed, skip);
  climb(pilot, optional, skip);
  rest(pilot, ['vit', 'end']);

  return pilot;
}

export function planJourney(optional = true, seed?: number, skip = false) {
  const pilot = reachThreshold(optional, seed, skip);
  const { field, world, campaign } = pilot;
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
  const cleared = new Set(
    pilot.events.flatMap((e) => (e.type === 'ARENA_CLEARED' ? [e.site] : [])),
  );
  assert.equal(cleared.size, optional ? 6 : 4);
  assert.equal(campaign.data.corridorClaimed, optional);
  assert.equal(count('ECHO_RECOVERED'), count('FALLEN'));
  assert.equal(
    Object.values(pilot.time).reduce((sum, n) => sum + n, 0),
    world.tick,
  );
  const retries = pilot.events.filter((e) => e.type === 'RETRY');
  console.error({
    seed: world.seed,
    optional,
    skip,
    time: pilot.time,
    ticks: world.tick,
    deaths: count('FALLEN'),
    combatJumps: pilot.combatJumps,
    lowerLandings: count('LOWER_LANDING'),
    cliffFalls: count('CLIFF_FALL'),
    retries: retries.filter((e) => !e.optional).length,
    optionalRetries: retries.filter((e) => e.optional).length,
    echoes: count('ECHO_RECOVERED'),
    bossDefeats: pilot.events.filter((e) => e.type === 'BOSS_DEFEATED').map((e) => e.tick),
    kills: campaign.data.kills,
    parry: count('ENEMY_PARRIED'),
  });
  return { seed: world.seed, mode: world.mode, steps: pilot.steps, checkpoints: pilot.checkpoints };
}
