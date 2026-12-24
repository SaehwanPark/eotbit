import assert from 'node:assert/strict';
import { newJourney } from '../../../src/domain/progression/journey';
import { Pilot } from './pilot';
import { travel } from './encounter';
import { rest, retry } from './journey';
import { fight } from './boss';

export function windcrest(seed: number, side: boolean) {
  const p = new Pilot(newJourney(seed));
  const { field, world } = p;
  p.act(1, [], ['confirm']);
  p.checkpoint(true);
  travel(p, 0, 1);
  if (side) {
    travel(p, 1, 2);
    travel(p, 2, 3);
  } else travel(p, 1, 3);
  travel(p, 3, 4);
  assert(fight(p, field.monolith, 'range'), '선돌지기');
  p.walk(field.monolith.arena, 2);
  travel(p, 4, 5);
  rest(p, ['vit', 'vit', 'vit', 'vit', 'end', 'res', 'forgeWhite', 'white']);
  const fork = side ? 7 : 6;
  travel(p, 5, fork);
  travel(p, fork, 8);
  travel(p, 8, 9);
  rest(p, ['vit', 'res', 'end']);
  for (const tactic of ['range', 'melee', 'kite', 'parry', 'counter'] as const) {
    if (!world.fighter.hp) retry(p);
    if (fight(p, field.eclipse, tactic)) break;
  }
  assert(p.campaign.data.bosses.eclipse, '그늘바람');
  p.checkpoint(true);
  assert(!p.steps.some((s) => s.input?.some((i) => i.kind === 'key' && i.code === 'Space')));
  console.error({
    seed,
    side,
    tick: world.tick,
    kills: p.campaign.data.kills,
    time: p.time,
    boss: p.events.filter((e) => e.type === 'BOSS_DEFEATED'),
    falls: p.events.filter((e) => e.type === 'FALLEN'),
  });
  return { seed, mode: 'field', scene: 'episode', steps: p.steps };
}
