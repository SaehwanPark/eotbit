import { begin, type Difficulty } from '../../../src/domain/progression/difficulty';
import assert from 'node:assert/strict';
import { sceneJourney } from '../../../src/app/playScenes';
import { Pilot } from './pilot';
import { fight, enter } from './boss';
import { retry } from './journey';
import type { Journey } from '../../../src/domain/progression/journey';

function resume(data: Journey) {
  const p = new Pilot(data);
  p.act(1);
  p.steps[0]!.reload = true;
  p.checkpoint(true);
  return p;
}

export function sunset(seed: number, hard = false) {
  const save = sceneJourney('noon', seed)!;
  const initialSave = hard ? { ...save, rating: begin('hard'), heals: 6 } : save;
  const a = new Pilot(initialSave);
  if (hard) a.strategy = 'counter';
  a.act(1);
  assert(fight(a, a.field.eclipse, hard ? 'melee' : 'kite', 8));
  assert.equal(a.campaign.data.completions, 0);
  assert.equal(a.world.rewards.resonance, 333);
  a.act(138);
  a.checkpoint(true);
  if (seed === 4) {
    a.act(155);
    a.checkpoint(true);
  }
  assert(a.campaign.data.night);
  const b = resume(a.campaign.snapshot());
  enter(b, b.field.night!);
  assert(!b.field.eclipse.active);
  for (let i = 0; b.world.fighter.hp > 0 && i < 160; i++) b.act(30);
  assert.equal(b.world.fighter.hp, 0);
  b.checkpoint(true);
  const saved = b.campaign.snapshot();
  assert.equal(saved.echo?.amount, 333);
  const c = resume(saved);
  c.walk(saved.echo!, 1);
  c.checkpoint(true);
  enter(c, c.field.night!);
  c.checkpoint(true);
  console.error({
    saved: a.world.tick,
    fallen: b.world.fighter.fallenAt,
    recovered: c.world.tick,
    amount: c.world.rewards.resonance,
  });
  assert.equal(c.world.rewards.resonance, 333);
  assert(!c.field.eclipse.active && c.campaign.sunsetAt === null);
  return {
    seed,
    ...(hard ? { initialSave } : { scene: 'noon' }),
    mode: 'field',
    steps: [...a.steps, ...b.steps, ...c.steps],
  };
}

export function morning(seed: number) {
  const p = new Pilot(sceneJourney('night', seed)!);
  p.act(1);
  for (const tactic of ['kite', 'range', 'melee', 'counter'] as const) {
    if (!p.world.fighter.hp) retry(p);
    if (fight(p, p.field.night!, tactic, 6)) break;
  }
  assert.equal(p.campaign.data.completions, 1);
  for (const ticks of [80, 196, 137, 101, 139]) {
    p.act(ticks);
    p.checkpoint(true);
  }
  p.act(1, [], ['confirm']);
  assert(p.campaign.showingExit);
  p.checkpoint(true);
  const saved = p.campaign.snapshot();
  const q = resume(saved);
  q.act(1, [], ['interact']);
  q.act(1, [], ['interact']);
  assert(q.campaign.menu);
  q.act(1, [], ['cycle']);
  q.act(532);
  q.checkpoint(true);
  q.act(1, [], ['confirm']);
  q.checkpoint(true);
  assert(q.campaign.menu);
  assert.equal(q.campaign.data.completions, 1);
  assert.equal(q.world.rewards.resonance, saved.resonance);
  assert.equal(q.campaign.data.kills, saved.kills);
  console.error({
    cleared: p.campaign.victoryAt,
    total: saved.resonance,
    kills: saved.kills,
    completions: saved.completions,
  });
  return { seed, scene: 'night', mode: 'field', steps: [...p.steps, ...q.steps] };
}

export function sigils(difficulty: Difficulty) {
  const seed = 2026;
  const easy = difficulty === 'easy';
  const initialSave = {
    ...sceneJourney('night', seed)!,
    rating: begin(difficulty),
    heals: difficulty === 'normal' ? 0 : 4,
  };
  const p = new Pilot(initialSave);
  p.strategy = easy ? 'blade' : 'counter';
  p.act(1);
  const b = p.field.night!;
  if (difficulty === 'hard') p.firstSigil = 'white';
  assert(fight(p, b, 'melee', difficulty === 'hard' ? 5 : 4));
  assert.equal(b.extinguished.size, 2);
  assert.equal(p.campaign.data.rating.best, difficulty);
  if (easy) {
    assert(!p.events.some((e) => e.type === 'SLASH' || e.type === 'FIRE_HOMING_BARRAGE'));
  } else {
    assert(p.events.some((e) => e.tick > b.shieldAt && e.tick < b.brokenAt && e.type === 'ABSORB'));
  }
  console.error({
    difficulty,
    shield: b.shieldAt,
    order: [...b.extinguished],
    broken: b.brokenAt,
    cleared: p.campaign.victoryAt,
  });
  for (const ticks of [80, 210, 194, 131, 152]) {
    p.act(ticks);
    p.checkpoint(true);
  }
  assert(p.campaign.showingExit);
  return { seed, mode: 'field', initialSave, steps: p.steps };
}
