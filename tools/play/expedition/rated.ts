import assert from 'node:assert/strict';
import { z } from 'zod';
import { begin, difficulties, type Difficulty } from '../../../src/domain/progression/difficulty';
import { newJourney } from '../../../src/domain/progression/journey';
import type { ScenarioStep } from '../scenario';
import { measure, planChapter, sampleChapter } from './measured';
import type { Pilot, Policy } from './pilot';
import { practice, startOver } from './return';

const query = z.tuple([
  z.literal('rated'),
  z.enum(difficulties),
  z.enum(['2026', '4']),
  z.enum(['0', '1']),
]);
const settings: Record<string, Record<number, Partial<Policy>>> = {
  'easy-2026-0': { 2: { finalCadence: 7 }, 3: { finalCadence: 7 }, 7: { nightCadence: 3 } },
  'easy-2026-1': { 1: { finalCadence: 7 }, 2: { finalCadence: 7 }, 3: { finalCadence: 7 } },
  'easy-4-0': {
    1: { fieldCadence: 7, lateCadence: 7 },
    2: { finalCadence: 7 },
    7: { nightCadence: 3 },
  },
  'easy-4-1': { 1: { fieldCadence: 6, lateCadence: 6 } },
  'normal-2026-0': { 4: { lateCadence: 6 }, 5: { lateCadence: 7 }, 6: { bossCadence: 7 } },
  'normal-2026-1': { 1: { lateCadence: 10 }, 4: { lateCadence: 6 } },
  'normal-4-0': {
    1: { fieldCadence: 13, lateCadence: 11 },
    2: { finalCadence: 8 },
    4: { finalCadence: 8 },
  },
  'normal-4-1': {
    1: { fieldCadence: 10, lateCadence: 10 },
    2: { finalCadence: 6 },
    4: { finalCadence: 8 },
    6: { bossCadence: 6 },
  },
  'hard-4-0': { 1: { fieldCadence: 6 }, 3: { fieldCadence: 5 } },
  'hard-4-1': { 5: { fieldCadence: 6 } },
};

function route(d: Difficulty, seed: number, side: boolean, stage: number): Omit<Policy, 'avoid'> {
  const ordinary = d === 'normal';
  const cadence = ordinary ? 5 : 8;
  return {
    strategy: d === 'easy' ? 'blade' : ordinary ? 'ordinary' : 'counter',
    oneAttempt: true,
    fieldCadence: 8,
    lateCadence: 8,
    bossCadence: cadence,
    finalCadence: cadence,
    ...(stage === 1 ? { select: d } : { bossStyle: 'melee', finalStyle: 'melee' }),
    ...(stage === 7 ? { nightCadence: 5 } : {}),
    ...(d === 'easy' && stage > 1
      ? { bladeBuild: true, finalStyle: 'kite' as const, finalCadence: stage === 7 ? 2 : 8 }
      : {}),
    ...(ordinary && stage <= 4
      ? {
          bossStyle: 'kite' as const,
          finalStyle: 'kite' as const,
          bossCadence: stage === 4 ? 8 : 5,
        }
      : {}),
    ...(ordinary && stage >= 5
      ? { punish: true, bossCadence: 8, finalCadence: stage === 6 ? 5 : 8 }
      : {}),
    ...settings[[d, seed, Number(side)].join('-')]?.[stage],
  };
}

// 같은 성장과 역속성 공략에서 난이도만 바꾼다. 이동이 끊긴 네 곳만 판단 간격을 조정한다.
function controlRoute(d: Difficulty, seed: number, side: boolean, stage: number) {
  const policy = route('hard', seed, side, stage);
  if (stage === 1) {
    policy.select = d;
    if (d === 'easy') policy.fieldCadence = 8;
  }
  if (d === 'normal' && ((stage === 4 && seed === 2026) || (stage === 5 && seed === 4 && side)))
    policy.lateCadence = 6;
  return policy;
}

function finish(p: Pilot, difficulty: Difficulty) {
  assert(p.campaign.showingExit);
  assert.deepEqual(p.campaign.data.rating, begin(difficulty, difficulty));
  p.act(1, [], ['interact']);
  p.act(1, [], ['interact']);
  assert(p.campaign.menu);
  p.checkpoint(true);
  p.steps.at(-1)!.expect!['shrine'] = { menu: true };
  p.steps.at(-1)!.expect!['journey'] = z.json().parse(p.campaign.snapshot());
  p.act(1, [], ['restart']);
  p.act(31);
  p.checkpoint(true);
  const q = startOver(p);
  assert.deepEqual(q.campaign.data.rating, begin(difficulty, difficulty));
  return q.steps;
}

export function rated(source: string) {
  if (source.startsWith('rated-practice-')) {
    const difficulty = z.enum(difficulties).parse(source.slice('rated-practice-'.length));
    // 본편에서 실제로 얻은 장비·재화·난이도 기록을 가진 비석에서 15개 연습을 연다.
    let saved = newJourney(2026);
    for (let stage = 1; stage <= 7; stage++) {
      const p = planChapter(saved, false, route('hard', 2026, false, stage));
      if (stage < 7) p.act(32);
      p.act(1, [], [stage < 7 ? 'confirm' : 'interact']);
      saved = p.campaign.snapshot();
    }
    return practice(saved.seed, { saved, difficulty });
  }
  const control = source.endsWith('-counter');
  const [, difficulty, raw, turn] = query.parse(source.replace(/-counter$/, '').split('-'));
  const seed = Number(raw),
    side = turn === '1';
  const steps: ScenarioStep[] = [];
  let saved = newJourney(seed);
  for (let stage = 1; stage <= 7; stage++) {
    const policy = (control ? controlRoute : route)(difficulty, seed, side, stage);
    const p = planChapter(saved, side, policy);
    const result = measure(p);
    const stats = {
      source,
      stage,
      ...result,
      healed: p.events.filter((e) => e.type === 'HEAL').length,
      deaths: p.events.filter((e) => e.type === 'FALLEN').length,
    };
    assert.equal(stats.wins, stage === 7 ? 3 : 2);
    assert.equal(stats.deaths, 0);
    if (policy.strategy === 'blade') {
      assert(
        !p.steps.some((s) =>
          s.input?.some((i) => i.kind === 'key' && (i.code === 'KeyE' || i.code === 'KeyF')),
        ),
      );
      assert.equal(result.releases, 0);
    } else {
      assert(result.releases > 0);
      if (policy.strategy === 'ordinary') assert.equal(result.perfect, 0);
      else assert(result.weak > 50);
      if (difficulty === 'hard') assert(result.chains > 0);
    }
    sampleChapter(p);
    if (stage > 1) p.steps[0]!.reload = true;
    else {
      p.steps[0]!.expect!['shrine'] = { choice: 'start', candidate: 'normal' };
      const selection = p.steps[difficulty === 'normal' ? 1 : 2]!;
      selection.expect = {
        journey: { rating: { difficulty, lowest: difficulty, best: null } },
        field: { population: p.field.enemies.length },
        opening: true,
      };
    }
    const last = p.steps.at(-1)!.expect!;
    last['charge'] = { absorbed: stats.absorbed, overflow: stats.overflow };
    last['journey'] = z.json().parse(p.campaign.snapshot());
    console.error('완주', JSON.stringify(stats));
    if (stage === 7) {
      const next = finish(p, difficulty);
      steps.push(...p.steps, ...next);
    } else {
      p.act(32);
      p.act(1, [], ['confirm']);
      saved = p.campaign.snapshot();
      assert.equal(saved.stageId, stage + 1);
      steps.push(...p.steps);
    }
  }
  return { seed, scene: 'rated', mode: 'field', steps };
}
