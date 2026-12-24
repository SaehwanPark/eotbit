import { checkpoint } from './checkpoint';
import { fight } from './boss';
import assert from 'node:assert/strict';
import { z } from 'zod';
import { begin, difficulties } from '../../../src/domain/progression/difficulty';
import { level } from '../../../src/domain/progression/growth';
import { newJourney, type Journey } from '../../../src/domain/progression/journey';
import { combatMetrics } from '../metrics';
import { runChapter } from './episode';
import { Perfect, Pilot, type Policy } from './pilot';

// 2026 본선·곁길, 4 본선·곁길 순의 필드 판단 간격. 실패한 결투도 그대로 관측한다.
const fields = {
  easy: { blade: [8, 8, 7, 6], ordinary: [8, 8, 8, 8], counter: [8, 8, 8, 8] },
  normal: { blade: [10, 11, 5, 8], ordinary: [8, 10, 11, 10], counter: [8, 8, 6, 6] },
  hard: { blade: [9, 8, 6, 5], ordinary: [10, 7, 5, 7], counter: [8, 8, 8, 8] },
} as const;

// 입력 작성 중 완벽 흡수가 발생한 경우 해당 우클릭을 빼고 처음부터 다시 계획한다.
// Chrome에는 최종 키·마우스 입력만 전달한다. 판정과 적의 시간은 그대로 흐른다.
export function planChapter(start: Journey, side: boolean, settings: Omit<Policy, 'avoid'>) {
  return plan((avoid) => runChapter(start, side, false, { ...settings, avoid }));
}
function plan(make: (avoid: Set<number>) => Pilot) {
  const avoid = new Set<number>();
  for (;;) {
    try {
      return make(avoid);
    } catch (e) {
      if (!(e instanceof Perfect) || avoid.has(e.press) || avoid.size >= 300) throw e;
      avoid.add(e.press);
    }
  }
}
export function measure(p: Pilot) {
  const metrics = combatMetrics(p.events);
  const last = p.events
    .slice()
    .reverse()
    .find((e) => 'source' in e && e.damage > 0);
  const { build } = p.campaign.data;
  const { time, world } = p;
  return {
    ...metrics,
    tick: world.tick,
    combat: time.boss + time.combat,
    boss: time.boss,
    death: world.fighter.hp <= 0 && last && 'source' in last ? last.source : null,
    absorbed: Math.round(p.absorbed),
    overflow: Math.round(p.overflow),
    heals: world.rewards.heals,
    level: level(build.stats),
    saber: build.saber,
  };
}
export function sampleChapter(p: Pilot) {
  const last = p.steps.at(-1)!;
  p.checkpoint(true);
  const player = last.expect!['player'];
  last.expect!['player'] = {
    ...(typeof player === 'object' ? player : {}),
    absorbed: p.world.fighter.absorbed,
    overflow: p.world.fighter.overflow,
  };
  let tick = 0;
  const entries = p.events.filter((e) => e.type === 'BOSS_START').map((e) => e.tick);
  for (const s of p.steps) {
    tick += s.ticks;
    const boss = s.expect?.['boss'];
    if (s === last || s === p.steps[0] || (boss && typeof boss === 'object' && 'alert' in boss))
      continue;
    if (s.expect && entries.length && tick >= entries[0]!) {
      entries.shift();
      s.capture = true;
      continue;
    }
    delete s.capture;
    delete s.expect;
  }
}

const query = z.tuple([
  z.literal('compare'),
  z.enum(difficulties),
  z.enum(['2026', '4']),
  z.enum(['0', '1']),
  z.enum(['blade', 'ordinary', 'counter', 'neutral']),
]);
export function compare(source: string) {
  const [, difficulty, raw, route, strategy] = query.parse(source.split('-'));
  const seed = Number(raw);
  const side = route === '1';
  const initialSave = { ...newJourney(seed), rating: begin(difficulty) };
  const fieldCadence =
    fields[difficulty][strategy === 'neutral' ? 'counter' : strategy][
      (seed === 4 ? 2 : 0) + Number(side)
    ]!;
  const bossCadence = strategy === 'ordinary' ? 5 : 8;
  const p = planChapter(initialSave, side, {
    strategy,
    fieldCadence,
    bossCadence,
    finalCadence: difficulty === 'normal' && strategy === 'blade' ? 7 : bossCadence,
    oneAttempt: true,
  });
  const result = measure(p);
  if (strategy === 'ordinary') assert.equal(result.perfect, 0);
  if (strategy === 'blade') assert.equal(result.releases, 0);
  console.error('측정', JSON.stringify({ source, fieldCadence, bossCadence, ...result }));
  sampleChapter(p);
  return { seed, mode: 'field', initialSave, steps: p.steps };
}

// 같은 비석・장비・방어 판단에서 해방만 금지한 쌍이다. 전투가 늘어져도 3분 뒤에는 멈춘다.
export function gate(source: string) {
  const [, , raw, speed, kind] = z
    .tuple([
      z.literal('rated'),
      z.literal('gate'),
      z.enum(['2', '3', '4', '5', '6', '7']),
      z.enum(['5', '6', '8']),
      z.enum(['blade', 'release']),
    ])
    .parse(source.split('-'));
  const stage = Number(raw) as Parameters<typeof checkpoint>[0];
  const cadence = Number(speed);
  const initialSave = checkpoint(stage, 'normal', 'threshold');
  const p = plan((avoid) => {
    const pilot = new Pilot(initialSave);
    pilot.strategy = 'ordinary';
    pilot.policy = {
      strategy: 'ordinary',
      fieldCadence: 8,
      bossCadence: cadence,
      punish: true,
      avoid,
      limit: 10800,
      noRelease: kind === 'blade',
    };
    pilot.act(1);
    fight(pilot, pilot.field.eclipse, 'melee', cadence);
    return pilot;
  });
  const result = measure(p);
  assert.equal(result.perfect, 0);
  if (kind === 'blade') assert.equal(result.releases, 0);
  sampleChapter(p);
  console.error(
    '대조',
    JSON.stringify({ source, ...result, remaining: Math.round(p.field.eclipse.hp) }),
  );
  return { seed: initialSave.seed, initialSave, mode: 'field', steps: p.steps };
}
