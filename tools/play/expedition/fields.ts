import assert from 'node:assert/strict';
import { z } from 'zod';
import { difficulties, type Difficulty } from '../../../src/domain/progression/difficulty';
import type { Chapter } from '../../../src/domain/progression/episode';
import { checkpoint } from './checkpoint';
import { Pilot } from './pilot';
import { travel, clear } from './encounter';
import { bridge } from './capital';
import { incline, mirror } from '../../../src/domain/world/rift';

export function route(
  stage: Exclude<Chapter, 1>,
  difficulty: Difficulty,
  side: boolean,
  cadence: number,
) {
  const late = stage === 4 || (stage === 7 && !side);
  const initialSave = checkpoint(stage, difficulty, late ? 'midpoint' : 'entrance');
  const p = new Pilot(initialSave);
  p.fieldCadence = cadence;
  p.strategy = stage === 3 ? 'blade' : 'counter';
  p.act(1);
  p.checkpoint(true);
  if (stage === 7 && !side) {
    travel(p, 5, 6);
    travel(p, 6, 8);
    travel(p, 8, 9);
    p.act(12, [], ['interact']);
    assert(p.campaign.menu);
    assert.equal(p.campaign.data.checkpoint, 'threshold');
  } else {
    if (stage === 5) {
      bridge(p);
      clear(p, p.field.layout.graph.sites[1]!);
    } else travel(p, late ? 5 : 0, 1);
    if (side && stage !== 4) {
      travel(p, 1, 2);
      travel(p, 2, 3);
    } else if (stage === 2) {
      p.walk(p.field.layout.graph.sites[1]!, 2.7);
      for (const guard of p.field.posts)
        if (guard.site.route.from.id === 1 && guard.site.route.to.id === 3) clear(p, guard.site);
      p.walk({ x: -4.42, z: -111.6 }, 0.7);
      p.walk({ x: -6, z: -115.8 }, 0.7);
      assert(p.world.ground > 3);
      p.checkpoint(true);
      clear(p, p.field.layout.graph.sites[3]!);
    } else travel(p, 1, 3);
    if (stage === 3) assert(p.campaign.data.lamp);
    if (stage === 7) {
      p.walk(p.field.layout.graph.sites[3]!, 2);
      bridge(p, incline);
      for (const lens of mirror) {
        p.walk(lens, 1);
        if (p.world.fighter.polarity !== lens.color) p.act(20, [], ['switch']);
        p.act(6, [], ['interact']);
        p.checkpoint(true);
      }
      assert(p.campaign.data.mirror);
      travel(p, 3, 4);
    }
  }
  p.act(75);
  p.checkpoint(true);
  return { p, initialSave };
}

export function patrol(source: string) {
  const [, s, difficulty, path] = z
    .tuple([
      z.literal('patrol'),
      z.enum(['2', '3', '4', '5', '6', '7']),
      z.enum(difficulties),
      z.enum(['0', '1']),
    ])
    .parse(source.split('-'));
  const stage = Number(s) as Exclude<Chapter, 1>;
  const { p, initialSave } = route(
    stage,
    difficulty,
    path === '1',
    stage === 3 && difficulty === 'easy' && path === '0' ? 5 : 8,
  );
  const { events, field, steps } = p;
  const count = (type: string) => events.filter((e) => e.type === type).length;
  const planned = events.reduce((sum, e) => sum + (e.type === 'COUNTER_WARNING' ? e.count : 0), 0);
  assert.equal(count('COUNTER_FIRE'), planned);
  if (difficulty === 'easy') assert.equal(planned, 0);
  else assert.equal(count('COUNTER_WARNING') + count('COUNTER_SKIPPED'), count('DEFEATED'));
  if (stage === 3)
    assert(!events.some((e) => e.type === 'SLASH' || e.type === 'FIRE_HOMING_BARRAGE'));
  let elapsed = 0,
    last = -500;
  for (const s of steps) {
    elapsed += s.ticks;
    if (s === steps.at(-1) || s === steps[0]) continue;
    if (s.capture && elapsed - last >= 430) {
      last = elapsed;
      continue;
    }
    delete s.capture;
    delete s.expect;
  }
  console.error({
    source,
    mobs: field.enemies.length,
    kills: count('DEFEATED'),
    planned,
    shots: count('COUNTER_FIRE'),
    skipped: count('COUNTER_SKIPPED'),
    tick: p.world.tick,
  });
  return { seed: initialSave.seed, mode: 'field', initialSave, steps };
}

// 반격탄이 모일 때 마우스를 왼쪽으로 돌린다. 시야가 좁을 때와 침수 눈금이 뜨는 순간을 각각 검증한다.
export function rearMarker(mine: boolean) {
  const { initialSave, p } = route(mine ? 3 : 5, 'hard', mine, 8);
  let remaining = mine ? 1451 : 1204;
  const steps = [];
  for (const s of p.steps) {
    const ticks = Math.min(s.ticks, remaining);
    steps.push({ ticks, input: s.input });
    remaining -= ticks;
    if (!remaining) break;
  }
  const threats = Array<string | null>(12).fill(null);
  threats[7] = mine ? 'black' : 'white';
  steps.push({
    ticks: mine ? 11 : 16,
    input: [
      ...(mine
        ? [
            { kind: 'key', code: 'ShiftLeft', down: true },
            { kind: 'key', code: 'ShiftLeft', down: false },
          ]
        : [{ kind: 'key', code: 'ArrowRight', down: false }]),
      { kind: 'key', code: 'KeyV', down: true },
      { kind: 'key', code: 'KeyV', down: false },
      { kind: 'key', code: 'KeyW', down: true },
      { kind: 'key', code: 'ArrowLeft', down: true },
      { kind: 'pointer', x: 20, y: 360 },
    ],
    capture: true,
    expect: {
      threats,
      ...(mine
        ? { player: { polarity: 'black' } }
        : {
            field: {
              clock: {
                warning: 'left',
                remaining: 60,
                indicator: '◀ 왼쪽 침수까지 1.0초  ·  ◇ 고정 지붕',
              },
            },
          }),
    },
  });
  return { seed: initialSave.seed, initialSave, mode: 'field', steps };
}

export function coastReturn() {
  const initialSave = { ...checkpoint(2, 'hard', 'midpoint'), checkpoint: 'entrance' as const };
  const p = new Pilot(initialSave);
  for (let trip = 0; trip < 2; trip++) {
    for (const action of ['interact', 'lock', 'up', 'confirm'] as const) p.act(1, [], [action]);
    assert.equal(p.field.current.kind, 'midpoint');
    p.checkpoint(true);
    for (const action of ['interact', 'lock', 'down', 'confirm'] as const) p.act(1, [], [action]);
    assert.equal(p.field.current.kind, 'entrance');
    p.checkpoint(true);
  }
  return { seed: initialSave.seed, mode: 'field', initialSave, steps: p.steps };
}
