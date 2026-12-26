import { incline, mirror } from '../../../src/domain/world/rift';
import { bridge, lockGear } from './capital';
import { snow } from './snow';
import { sceneJourney } from '../../../src/app/playScenes';
import assert from 'node:assert/strict';
import { newJourney } from '../../../src/domain/progression/journey';
import { Pilot, type Policy } from './pilot';
import { clear, travel } from './encounter';
import { rest, retry } from './journey';
import { startOver } from './return';
import { fight } from './boss';

import type { Journey } from '../../../src/domain/progression/journey';
import { level, levelCost, forgeCost } from '../../../src/domain/progression/growth';
import type { ShrineRow } from '../../../src/simulation/field/campaign';
import type { ScenarioStep } from '../scenario';
import { forgeGoals, pattern } from './checkpoint';
function grow(p: Pilot, goal: number, forge: number) {
  const keys: ShrineRow[] = [];
  const { build } = p.campaign.data;
  const order = p.policy?.bladeBuild
    ? (['vit', 'vit', 'str', 'vit', 'str', 'pol', 'str', 'str', 'end', 'vit'] as const)
    : pattern;
  for (let i = level(build.stats); i < goal; i++) keys.push(order[i % order.length]!);
  const stock = { ...build.crystals };
  for (let i = build.saber; i < forge; i++) {
    const color = stock.white >= stock.black ? 'white' : 'black';
    const cost = forgeCost(i);
    if (stock[color] < cost) break;
    keys.push(color === 'white' ? 'forgeWhite' : 'forgeBlack');
    stock[color] -= cost;
  }
  rest(p, keys);
}
export function runChapter(
  start: Journey,
  side: boolean,
  stopBeforeFinal = false,
  policy?: Policy,
) {
  const p = new Pilot(start);
  if (policy) {
    p.policy = policy;
    p.strategy = policy.strategy;
    p.fieldCadence = policy.fieldCadence;
  }
  const { seed, stageId: stage } = start;
  const { field, world } = p;
  if (policy?.select) {
    p.campaign.choice = 'start';
    p.campaign.opening = false;
    p.act(1);
    p.checkpoint(true);
    if (policy.select !== 'normal') p.act(1, [], [policy.select === 'hard' ? 'down' : 'up']);
    p.act(1, [], ['confirm']);
    assert.equal(p.campaign.data.rating.difficulty, policy.select);
    p.checkpoint();
  }
  p.act(1, [], ['confirm']);
  p.checkpoint(true);
  if (stage === 4) snow(p, side ? 3 : 0);
  else {
    if (stage === 5) {
      bridge(p);
      clear(p, field.layout.graph.sites[1]!);
    } else travel(p, 0, 1);
    if (side) {
      travel(p, 1, 2);
      travel(p, 2, 3);
    } else travel(p, 1, 3);
    if (stage === 7) {
      p.walk(field.layout.graph.sites[3]!, 2);
      bridge(p, incline);
      for (const lens of mirror) {
        p.walk(lens, 1);
        if (world.fighter.polarity !== lens.color) p.act(20, [], ['switch']);
        p.act(6, [], ['interact']);
        p.checkpoint(true);
      }
      assert(p.campaign.data.mirror);
    }
    travel(p, 3, 4);
    const won = fight(
      p,
      field.monolith,
      policy?.bossStyle ?? (policy?.strategy === 'ordinary' ? 'kite' : 'melee'),
      policy?.bossCadence ?? 8,
    );
    if (!won && policy?.oneAttempt) return p;
    assert(won, field.monolith.name);
    p.walk(field.monolith.arena, 2);
    if (stage === 5) {
      lockGear(p);
      p.walk(field.stones[1]!, 2);
    } else travel(p, 4, 5);
  }
  if (policy?.stopAtMidpoint) {
    p.act(12, [], ['interact']);
    assert(p.campaign.menu && p.campaign.data.bosses.monolith);
    assert.equal(p.campaign.data.checkpoint, 'midpoint');
    p.checkpoint(true);
    return p;
  }
  const forge = forgeGoals[stage - 1]!;
  if (stage === 1) rest(p, ['vit', 'vit', 'vit', 'vit', 'end', 'res', 'forgeWhite']);
  else grow(p, stage * 10 - 5, forge - 1);
  if (policy?.lateCadence) p.fieldCadence = policy.lateCadence;
  if (stage === 4) {
    travel(p, 5, 1);
    travel(p, 1, 3);
    travel(p, 3, 8);
  } else {
    const fork = side ? 7 : 6;
    travel(p, 5, fork);
    travel(p, fork, 8);
  }
  travel(p, 8, 9);
  if (stage === 1) rest(p, ['vit', 'res', 'end', 'forgeBlack']);
  else grow(p, stage * 10, forge);
  if (stopBeforeFinal) {
    p.checkpoint(true);
    console.error({
      gate: world.tick,
      parries: p.events.filter((e) => e.type === 'ENEMY_PARRIED').length,
      mirror: p.campaign.data.mirror,
      checkpoint: p.campaign.data.checkpoint,
    });
    return p;
  }
  const tactics =
    stage <= 4 || stage === 6
      ? (['kite', 'counter', 'melee', 'parry', 'range'] as const)
      : (['counter', 'melee', 'kite', 'parry', 'range'] as const);
  const approaches = policy?.finalStyle
    ? [policy.finalStyle]
    : policy?.strategy === 'ordinary'
      ? (['kite'] as const)
      : tactics;
  for (const tactic of approaches) {
    if (!world.fighter.hp) retry(p);
    if (fight(p, field.eclipse, tactic, policy?.finalCadence ?? policy?.bossCadence ?? 8)) break;
    if (policy?.oneAttempt) return p;
  }
  if (stage === 7) {
    assert(p.campaign.data.night && p.campaign.sunsetAt !== null);
    for (const moment of [146, 265, 390]) {
      p.act(moment - (world.tick - p.campaign.sunsetAt));
      p.checkpoint(true);
    }
    assert(field.night!.active);
    for (const tactic of policy?.nightCadence ? (['melee'] as const) : approaches) {
      if (!world.fighter.hp) retry(p);
      if (fight(p, field.night!, tactic, policy?.nightCadence ?? policy?.bossCadence ?? 8)) break;
      if (policy?.oneAttempt) return p;
    }
    assert.equal(p.campaign.data.completions, 1);
    for (const ticks of [80, 210, 194, 131, 152]) {
      p.act(ticks);
      p.checkpoint(true);
    }
  }
  assert(p.campaign.data.bosses.eclipse, field.eclipse.name);
  p.checkpoint(true);
  if (stage === 1)
    assert(!p.steps.some((s) => s.input?.some((i) => i.kind === 'key' && i.code === 'Space')));
  if (!policy)
    console.error({
      seed,
      stage,
      hits: p.events.filter((e) => e.type === 'HIT').length,
      heals: p.events.filter((e) => e.type === 'HEAL').length,
      level: level(p.campaign.data.build.stats),
      saber: p.campaign.data.build.saber,
      balance: p.world.rewards.resonance,
      cost: levelCost(p.campaign.data.build.stats),
      crystals: p.campaign.data.build.crystals,
      side,
      tick: world.tick,
      kills: p.campaign.data.kills,
      time: p.time,
      ...(stage === 4 && { chambers: p.chambers }),
      boss: p.events.filter((e) => e.type === 'BOSS_DEFEATED'),
      falls: p.events.filter((e) => e.type === 'FALLEN'),
    });
  return p;
}

export function approach(seed: number) {
  const p = runChapter(sceneJourney('rift', seed)!, seed === 4, true);
  return { seed, scene: 'rift', mode: 'field', steps: p.steps };
}
function nextChapter(p: Pilot) {
  p.act(32);
  p.act(1, [], ['confirm']);
  return p.campaign.snapshot();
}

// 이전 장을 같은 입력으로 마친 저장에서 시작한다. 장 안의 틱을 바로 지정할 수 있다.
export function singleChapter(seed: number, side: boolean, stage: number) {
  let initialSave = newJourney(seed);
  for (let i = 1; i < stage; i++) {
    initialSave = nextChapter(runChapter(initialSave, side));
    assert.equal(initialSave.stageId, i + 1);
  }
  const { steps } = runChapter(initialSave, side);
  return { seed, mode: 'field', initialSave, steps };
}

// 마지막 해방으로 불돌을 쓰러뜨리기 직전에 멈춰 후반의 직교하는 두 균열을 모두 맞는다.
export function mineCross() {
  const route = singleChapter(2026, false, 3);
  let last = -1;
  for (const [index, step] of route.steps.entries())
    if (step.input?.some((e) => e.kind === 'key' && e.code === 'KeyE' && e.down)) last = index;
  assert(last > 0);
  const steps: ScenarioStep[] = route.steps.slice(0, last);
  const start = steps.reduce((n, s) => n + s.ticks, 0);
  assert.equal(start, 12250);
  steps.push({ ticks: 310, capture: true });
  return { ...route, steps };
}

// 같은 백탄이 나온 틱부터 표적 고정을 풀어 설면과 나무 그늘을 차례로 배경에 둔다.
export function snowShade() {
  const route = singleChapter(2026, false, 4);
  const steps: ScenarioStep[] = [];
  let remaining = 12045;
  for (const step of route.steps) {
    const ticks = Math.min(remaining, step.ticks);
    steps.push({ ticks, input: step.input });
    remaining -= ticks;
    if (!remaining) break;
  }
  assert.equal(remaining, 0);
  steps.push({
    ticks: 55,
    input: [
      { kind: 'key', code: 'Tab', down: true },
      { kind: 'key', code: 'Tab', down: false },
      { kind: 'pointer', x: 560, y: 248 },
    ],
    capture: true,
    expect: { player: { locked: null } },
  });
  return { ...route, steps };
}

export function episode(seed: number, side: boolean, end: number, restart = false) {
  let start = newJourney(seed);
  const steps: ScenarioStep[] = [];
  for (let stage = 1; stage <= end; stage++) {
    const p = runChapter(start, side);
    if (stage > 1) p.steps[0]!.reload = true;
    // 장별 입구·지형·보스·격파 캡처는 유지하고 동일 교전의 연속 표본은 이벤트로 확인한다.
    if (end > 1) {
      let last = -600,
        at = 0;
      const sunset =
        stage === 7
          ? p.events.find((e) => e.type === 'BOSS_DEFEATED' && e.boss === 'eclipse')?.tick
          : undefined;
      const finale = p.campaign.victoryAt;
      const night = p.field.night;
      for (const s of p.steps) {
        at += s.ticks;
        const story =
          stage === 7 &&
          (at >= finale ||
            (sunset !== undefined && at >= sunset && at <= sunset + 390) ||
            (night && at >= night.shieldAt && at <= night.brokenAt));
        if (s.capture && at - last < 500 && s !== p.steps.at(-1) && !story) s.capture = false;
        else if (s.capture) last = at;
      }
    }
    steps.push(...p.steps);
    if (stage === 7 && restart) {
      const before = p.steps.length;
      const again = startOver(p);
      steps.push(...p.steps.slice(before), ...again.steps);
    }
    if (end === 1 || stage === 7) break;
    start = nextChapter(p);
    assert.equal(start.stageId, stage + 1);
    steps.push(...p.steps.slice(-2));
  }
  if (end > 1 && end < 7)
    steps.push({
      ticks: 1,
      reload: true,
      capture: true,
      expect: {
        opening: true,
        journey: {
          stageId: end + 1,
          completions: 0,
          clears: 1,
          build: { saber: start.build.saber, stats: { ...start.build.stats } },
        },
      },
    });
  return { seed, mode: 'field', scene: 'episode', steps };
}
export function windcrest(seed: number, side: boolean) {
  return episode(seed, side, 1);
}

export function retryChapter(seed: number, scene: string) {
  const start = sceneJourney(scene, seed)!;
  const first = new Pilot(start);
  first.act(1);
  first.checkpoint(true);
  first.walk(first.field.eclipse.arena, 13);
  first.act(1);
  first.checkpoint(true);
  for (let i = 0; i < 120 && first.world.fighter.hp > 0; i++) first.act(30);
  assert.equal(first.world.fighter.hp, 0);
  first.checkpoint(true);
  const saved = first.campaign.snapshot();
  const echo = saved.echo!;
  assert.equal(echo.amount, 333);
  const again = new Pilot(saved);
  again.act(1);
  again.steps[0]!.reload = true;
  again.checkpoint(true);
  again.walk(echo, 1);
  again.checkpoint(true);
  assert.equal(again.campaign.data.echo, null);
  assert.equal(again.world.rewards.resonance, 333);
  console.error({
    scene,
    seed,
    fallen: first.world.fighter.fallenAt,
    recovered: again.world.tick,
    echo,
  });
  return { scene, seed, mode: 'field', steps: [...first.steps, ...again.steps] };
}
