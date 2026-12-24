import { checkpoint } from './checkpoint';
import assert from 'node:assert/strict';
import { sceneJourney } from '../../../src/app/playScenes';
import { begin, type Difficulty } from '../../../src/domain/progression/difficulty';
import { newJourney } from '../../../src/domain/progression/journey';
import { duels } from '../../../src/domain/progression/practice';
import { fight } from './boss';
import { travel } from './encounter';
import { Pilot, type Strategy } from './pilot';

export function fork(
  seed: number,
  side: boolean,
  difficulty: Difficulty,
  release: boolean,
  cadence = 8,
) {
  const fresh = newJourney(seed);
  const initialSave = {
    ...fresh,
    rating: begin(difficulty),
    introSeen: true,
    activated: ['entrance', 'midpoint'] as const,
    checkpoint: 'midpoint' as const,
    bosses: { monolith: true, eclipse: false },
    build: { ...fresh.build, stats: { ...fresh.build.stats, vit: 14, end: 11, res: 11 }, saber: 1 },
    heals: 3,
  };
  const p = new Pilot(initialSave);
  p.fieldCadence = cadence;
  p.strategy = release ? 'counter' : 'blade';
  travel(p, 5, side ? 7 : 6);
  p.checkpoint(true);
  return { seed, mode: 'field', initialSave, steps: p.steps, events: p.events, tick: p.world.tick };
}

export function practiceTrial(
  index: number,
  strategy: Strategy = 'counter',
  tactic: Parameters<typeof fight>[2] = 'melee',
  cadence = 8,
  seed = 2026,
) {
  const saved = sceneJourney('complete', seed)!;
  const duel = duels[index]!;
  const initialSave = {
    ...saved,
    rating: begin('hard'),
    build:
      index < 2
        ? {
            ...newJourney(seed).build,
            stats: { vit: 15, str: 10, res: 12, end: 12, pol: 10 },
            saber: 2,
          }
        : duel.stageId === 1
          ? saved.build
          : checkpoint(
              duel.stageId,
              'hard',
              duel.target === 'monolith' ? 'entrance' : 'threshold',
              seed,
            ).build,
  };
  const home = new Pilot(initialSave);
  home.act(1, [], ['interact']);
  home.act(1, [], ['heal']);
  for (let n = 0; n < index; n++) home.act(1, [], ['down']);
  home.act(1, [], ['confirm']);
  assert.equal(home.campaign.practiceRequest, index);
  const p = new Pilot(initialSave, duel);
  p.strategy = 'counter';
  const boss = p.field[duel.target]!;
  p.act(2);
  p.steps[0]!.reload = true;
  if (index >= 2 && boss.hard) {
    assert(!fight(p, boss, tactic, cadence, true));
    assert(
      p.events.some((e) => e.type === 'BOSS_CHAIN'),
      duel.name,
    );
  }
  for (let i = 0; i < 240 && !p.world.practice!.result; i++) p.act(60);
  assert.equal(p.world.practice!.result, 'lost', duel.name);
  p.checkpoint(true);
  p.act(1, [], ['restart']);
  assert.equal(boss.extensionAt, null);
  assert.equal(p.world.barrage.shots.count, 0);
  assert.equal(boss.charge, 'idle');
  assert.equal(boss.phase, 1);
  assert.equal(boss.cue, '');
  assert.equal(p.world.barrage.waves.length, 0);
  assert.equal(p.field.monolith.refuge, null);
  assert.equal(p.field.monolith.bell, null);
  assert.equal(p.field.eclipse.fissures.length, 0);
  assert.equal(p.field.eclipse.lines.length, 0);
  assert.equal(p.field.eclipse.sigil, 0);
  assert(!p.field.eclipse.elevated && !p.field.eclipse.crossing);
  assert(!p.field.clockwork?.reversing);
  assert(!p.field.eclipse.drones.some((d) => d.hp > 0));
  p.strategy = strategy;
  p.act(1);
  p.checkpoint(true);
  p.steps.at(-1)!.expect!['boss'] = { cue: '', phase: 1, charge: 'idle', extensionAt: null };
  const won = fight(p, boss, tactic, cadence);
  p.checkpoint(true);
  p.steps.at(-1)!.expect!['practice'] = { result: won ? 'won' : 'lost' };
  p.act(1, [], ['interact']);
  const back = new Pilot(initialSave);
  back.act(1);
  back.checkpoint();
  back.steps[0]!.reload = true;
  back.steps[0]!.expect!['journey'] = JSON.parse(JSON.stringify(initialSave));
  return {
    seed,
    initialSave,
    mode: 'field',
    steps: [...home.steps, ...p.steps, ...back.steps],
    won,
    events: p.events,
    tick: p.world.tick,
  };
}

export function trial(source: string) {
  if (source === 'trial-retry-1' || source === 'trial-retry-2')
    return retryWindcrest(source.endsWith('2'));
  const branch = /^fork-(normal|hard)-(6|7)-(blade|release)$/.exec(source);
  if (branch)
    return fork(
      2026,
      branch[2] === '7',
      branch[1] === 'hard' ? 'hard' : 'normal',
      branch[3] === 'release',
    );
  const duel = /^trial-(\d+)-(melee|counter|kite|parry|range)$/.exec(source);
  assert(duel);
  const tactic = duel[2];
  assert(
    tactic === 'melee' ||
      tactic === 'counter' ||
      tactic === 'kite' ||
      tactic === 'parry' ||
      tactic === 'range',
  );
  const result = practiceTrial(Number(duel[1]) - 1, 'counter', tactic);
  assert(result.won, source);
  return result;
}

export function retryWindcrest(ruler: boolean) {
  const seed = 2026;
  const initialSave = {
    ...newJourney(seed),
    introSeen: true,
    rating: begin('hard'),
    resonance: 333,
    ...(ruler
      ? {
          activated: ['entrance', 'threshold'] as const,
          checkpoint: 'threshold' as const,
          bosses: { monolith: true, eclipse: false },
        }
      : {}),
  };
  const p = new Pilot(initialSave);
  const approach = () => {
    if (ruler) p.walk(p.field.eclipse.arena, 13);
    else {
      travel(p, 0, 1);
      travel(p, 1, 3);
      travel(p, 3, 4);
      p.walk(p.field.monolith.arena, 13);
    }
    assert.equal(p.field.boss?.kind, ruler ? 'eclipse' : 'monolith');
    p.checkpoint(true);
  };
  approach();
  for (let i = 0; i < 160 && p.world.fighter.hp; i++) p.act(30);
  assert.equal(p.world.fighter.hp, 0);
  p.checkpoint(true);
  p.act(1, [], ['restart']);
  p.checkpoint(true);
  assert(!p.world.barrage.shots.count && !p.world.barrage.counters.pending.length);
  approach();
  assert.equal(p.field.boss!.phase, 1);
  assert.equal(p.field.boss!.extensionAt, null);
  return { seed, mode: 'field', initialSave, steps: p.steps };
}
