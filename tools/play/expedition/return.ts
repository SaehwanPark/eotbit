import { difficulties, type Difficulty } from '../../../src/domain/progression/difficulty';
import { duels } from '../../../src/domain/progression/practice';
import { fight } from './boss';
import type { ScenarioStep } from '../scenario';
import { z } from 'zod';
import assert from 'node:assert/strict';
import { sceneJourney } from '../../../src/app/playScenes';
import { nextRun, type Journey } from '../../../src/domain/progression/journey';
import { Pilot, type Action } from './pilot';

function tap(p: Pilot, key: Action) {
  p.act(1, [], [key]);
}

export function startOver(p: Pilot) {
  const saved = p.campaign.snapshot();
  assert(p.campaign.showingExit);
  tap(p, 'confirm');
  p.checkpoint(true);
  p.steps.at(-1)!.expect!['confirmingRun'] = true;
  tap(p, 'interact');
  assert.deepEqual(p.campaign.snapshot(), saved);
  p.checkpoint(true);
  p.steps.at(-1)!.expect!['confirmingRun'] = false;
  tap(p, 'confirm');
  tap(p, 'confirm');
  assert(p.campaign.transit);
  const next = nextRun(saved);
  assert.deepEqual(p.campaign.snapshot(), next);
  const q = loadAtShrine(next, 135);
  q.checkpoint(true);
  q.steps.at(-1)!.expect = {
    ...q.steps.at(-1)!.expect,
    opening: true,
    unlockedStage: 1,
    field: { stage: 1, version: 6 },
    journey: z.json().parse({ ...next, introSeen: true }),
  };
  tap(q, 'confirm');
  tap(q, 'interact');
  assert(q.campaign.menu);
  q.checkpoint(true);
  return q;
}

function loadAtShrine(data: Journey, ticks = 1) {
  const p = new Pilot(data);
  p.act(ticks);
  p.steps[0]!.reload = true;
  return p;
}

export function homecoming(seed: number) {
  const p = new Pilot(sceneJourney('complete', seed)!);
  tap(p, 'interact');
  tap(p, 'restart');
  p.act(31);
  p.checkpoint(true);
  const q = startOver(p);
  for (let i = 0; i < 7; i++) tap(q, 'down');
  tap(q, 'confirm');
  q.checkpoint(true);
  assert.deepEqual(q.campaign.data.build.cores, { white: 'dawn', black: null });
  const r = loadAtShrine(q.campaign.snapshot());
  r.checkpoint(true);
  r.steps.at(-1)!.expect!['journey'] = {
    stageId: 1,
    archive: [],
    completions: 1,
    clears: 2,
    echo: null,
    build: { cores: { white: 'dawn', black: null } },
  };
  return { seed, scene: 'complete', mode: 'field', steps: [...p.steps, ...q.steps, ...r.steps] };
}

function checkPractice(p: Pilot, capture = true) {
  const practice = p.world.practice!;
  p.checkpoint(capture);
  p.steps.at(-1)!.expect!['practice'] = {
    name: practice.duel.name,
    result: practice.result,
    returning: practice.returning,
  };
}

export function practice(seed: number, rated?: { saved: Journey; difficulty: Difficulty }) {
  const saved = rated?.saved ?? sceneJourney('complete', seed)!;
  const difficulty = rated?.difficulty ?? saved.rating.difficulty;
  const steps: ScenarioStep[] = [];
  let home = new Pilot(saved);
  const indexes = seed === 2026 ? duels.map((_, i) => i) : [14, 13, 0];
  for (const index of indexes) {
    tap(home, 'interact');
    tap(home, 'heal');
    if (index === 0) {
      tap(home, 'interact');
      assert(home.campaign.menu && home.campaign.practiceIndex === null);
      tap(home, 'heal');
    }
    const direction = index > 7 ? 'up' : 'down';
    const n = Math.min(index, duels.length - index);
    for (let i = 0; i < n; i++) tap(home, direction);
    const duel = duels[index]!;
    if (rated) {
      for (let turn = 0; turn < difficulties.length; turn++) {
        tap(home, 'turnRight');
        if (home.campaign.practiceDifficulty === difficulty) break;
      }
      assert.equal(home.campaign.practiceDifficulty, difficulty);
    }
    home.checkpoint(index === 14 || !index);
    home.steps.at(-1)!.expect!['shrine'] = {
      menu: true,
      practiceIndex: index,
      practiceDifficulty: difficulty,
    };
    tap(home, 'confirm');
    assert.equal(home.campaign.practiceRequest, index);
    steps.push(...home.steps);
    const p = new Pilot({ ...saved, rating: { ...saved.rating, difficulty } }, duel);
    p.act(42);
    p.steps[0]!.reload = true;
    const boss = p.field[duel.target]!;
    assert.equal(p.field.boss?.name, duel.name);
    checkPractice(p);
    if (rated) {
      assert.equal(boss.hard, difficulty === 'hard');
      p.steps.at(-1)!.expect!['boss'] = { maxHp: boss.maxHp };
      p.steps.at(-1)!.expect!['journey'] = { rating: { difficulty } };
      p.strategy = difficulty === 'easy' ? 'blade' : 'counter';
    } else if (index === 14) {
      p.act(2200);
      assert.equal(p.world.practice!.result, 'lost');
      checkPractice(p);
      if (seed === 4) {
        tap(p, 'restart');
        p.act(1);
        assert.equal(p.world.fighter.hp, p.world.fighter.stats.maxHp);
        assert.equal(p.world.rewards.heals, saved.heals);
        checkPractice(p);
      }
    }
    if (rated || !index || (index >= 13 && seed === 4)) {
      const cadence = difficulty === 'easy' && index >= 13 ? (index === 13 ? 6 : 5) : 8;
      const win = rated
        ? fight(p, boss, 'melee', cadence)
        : fight(p, boss, index === 14 ? 'kite' : 'melee', index === 13 ? 8 : 6);
      if (rated)
        for (const step of p.steps.slice(1, -1)) {
          delete step.capture;
          delete step.expect;
        }
      assert(win, duel.name);
      checkPractice(p);
      assert.equal(p.world.practice!.result, 'won');
      assert.equal(p.campaign.finaleAt, null);
      assert.equal(p.campaign.sunsetAt, null);
    }
    console.error(
      index + 1,
      duel.name,
      p.world.tick,
      p.world.practice!.result ?? 'exit',
      p.world.rewards.heals,
    );
    if (rated || index !== 1) {
      tap(p, 'interact');
      checkPractice(p, false);
    }
    steps.push(...p.steps);
    home = loadAtShrine(saved);
    home.checkpoint(index === 14 || index === 0);
    home.steps.at(-1)!.expect!['journey'] = z.json().parse(saved);
  }
  return {
    seed,
    ...(rated ? { initialSave: saved } : { scene: 'complete' }),
    mode: 'field',
    steps: [...steps, ...home.steps],
  };
}
