import { fight } from './boss';
import { Pilot } from './pilot';
import assert from 'node:assert/strict';
import { z } from 'zod';
import { duels } from '../../../src/domain/progression/practice';
import { combatMetrics } from '../metrics';
import { checkpoint } from './checkpoint';
import { planChapter } from './measured';
import { practiceTrial } from './trials';

const query = z.tuple([
  z.literal('duel'),
  z.coerce.number().int().min(3).max(15),
  z.enum(['counter', 'neutral', 'story']),
]);

export function keeper(stage: 2 | 3 | 4 | 5 | 6 | 7, fieldCadence = 8, bossCadence = 8) {
  const initialSave = checkpoint(stage, 'hard', 'entrance');
  const p = planChapter(initialSave, false, {
    strategy: 'counter',
    fieldCadence,
    bossCadence,
    stopAtMidpoint: true,
  });
  return {
    initialSave,
    seed: initialSave.seed,
    steps: p.steps,
    mode: 'field',
    events: p.events,
    tick: p.world.tick,
  };
}

export function ruler(stage: 2 | 3 | 4 | 5 | 6 | 7, cadence = 8) {
  const initialSave = checkpoint(stage, 'hard', 'threshold');
  const p = new Pilot(initialSave);
  p.strategy = 'counter';
  p.demonstrate = true;
  p.act(1);
  p.checkpoint(true);
  const won = fight(p, p.field.eclipse, 'melee', cadence);
  assert(
    won && (stage === 7 ? p.campaign.data.night : p.campaign.data.bosses.eclipse),
    p.field.eclipse.name,
  );
  p.act(31);
  p.checkpoint(true);
  return {
    initialSave,
    seed: initialSave.seed,
    steps: p.steps,
    mode: 'field',
    events: p.events,
    tick: p.world.tick,
  };
}
export function firstNight(first: 'black' | 'white', retry = false) {
  const initialSave = { ...checkpoint(7, 'hard', 'threshold'), night: true };
  const p = new Pilot(initialSave);
  p.firstSigil = first;
  p.strategy = 'counter';
  p.act(1);
  const b = p.field.night!;
  if (retry) {
    assert(!fight(p, b, 'melee', 4, true));
    assert.deepEqual([...b.extinguished], [first]);
    for (let i = 0; i < 220 && p.world.fighter.hp; i++) p.act(60);
    assert.equal(p.world.fighter.hp, 0);
    p.checkpoint(true);
    p.act(1, [], ['restart']);
    assert(!p.field.eclipse.active && p.campaign.data.night);
    assert(!b.shielding && !b.interlude && b.extinguished.size === 0);
    assert.equal(p.world.barrage.shots.count, 0);
    p.checkpoint(true);
  }
  assert(fight(p, b, 'melee', 4));
  assert.equal([...b.extinguished][0], first);
  assert.equal(b.extinguished.size, 2);
  assert.equal(p.campaign.data.rating.best, 'hard');
  const chain = p.events.filter((e) => e.type === 'BOSS_CHAIN').at(-1)!;
  assert(p.events.some((e) => e.type === 'ABSORB' && e.tick > chain.tick && e.tick < b.brokenAt));
  console.error('문양', first, b.shieldAt, chain.tick, b.brokenAt, p.campaign.victoryAt);
  p.checkpoint(true);
  return {
    initialSave,
    mode: 'field',
    seed: initialSave.seed,
    steps: p.steps,
    events: p.events,
    tick: p.world.tick,
  };
}
export function duel(source: string) {
  const [, id, kind] = query.parse(source.split('-'));
  const { stageId, target } = duels[id - 1]!;
  assert(stageId !== 1);
  const story = kind === 'story';
  const result = story
    ? target === 'monolith'
      ? keeper(stageId)
      : target === 'night'
        ? firstNight('black')
        : ruler(stageId)
    : practiceTrial(id - 1, kind);
  const { steps, events, tick } = result;
  const start = events.filter((e) => e.type === 'BOSS_START').at(-1)!.tick;
  const fight = events.filter((e) => e.tick >= start);
  const metrics = combatMetrics(fight);
  assert(metrics.chains > 0 && metrics.wins === 1, source);
  console.error(
    '결투',
    JSON.stringify({
      source,
      ticks: tick - start,
      ...metrics,
      parries: fight.filter((e) => e.type === 'ENEMY_PARRIED').length,
    }),
  );
  // 본편 전조와 피난 지점, 패배·재개·결과 및 원래 여정 복귀를 각각 비교한다.
  for (const s of steps) {
    if (
      s === steps.at(-1) ||
      s.reload ||
      s.expect?.['practice'] ||
      s.expect?.['boss'] ||
      s === steps[0]
    )
      continue;
    if (s.expect && (s.expect['player'] as { hp?: number })?.hp === 0) continue;
    delete s.capture;
    delete s.expect;
  }
  return result;
}
