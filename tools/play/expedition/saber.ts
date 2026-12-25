import assert from 'node:assert/strict';
import { begin } from '../../../src/domain/progression/difficulty';
import { newJourney } from '../../../src/domain/progression/journey';
import type { GameEvent } from '../../../src/simulation/events';
import { enter } from './boss';
import { travel } from './encounter';
import { Pilot, type Action } from './pilot';

// 입구에서 실제로 걸어간다. 첫 돌격은 빔과 겹치고 쳐낸 다음 가까운 거리에서 반격한다.
export function saberMonolith() {
  const seed = 2026;
  const run = newJourney(seed);
  const initialSave = {
    ...run,
    introSeen: true,
    rating: begin('normal'),
    build: { ...run.build, stats: { ...run.build.stats, vit: 22, end: 15 } },
  };
  const p = new Pilot(initialSave);
  travel(p, 0, 1);
  travel(p, 1, 3);
  travel(p, 3, 4);
  p.walk(p.field.monolith.arena, 13);
  enter(p, p.field.monolith);
  const start = p.events.find((e) => e.type === 'BOSS_START')!.tick;
  for (const step of p.steps) delete step.capture;

  function frame(age: number, hold: Action[] = [], tap: Action[] = [], type?: GameEvent['type']) {
    const tick = start + age;
    p.act(tick - p.world.tick, hold, tap);
    const step = p.steps.at(-1)!;
    const boss = p.field.monolith;
    assert(boss.active && p.world.fighter.hp > 0);
    const hit = type && p.events.find((e) => e.tick === tick && e.type === type);
    if (type) assert(hit, '선돌지기 ' + age + '틱 ' + type);
    // Node와 Chrome의 삼각함수 끝자리 차이를 피하고 접촉 좌표는 두 브라우저 기록끼리 대조한다.
    const event =
      hit?.type === 'MELEE_HIT'
        ? {
            type: hit.type,
            tick,
            comboStep: hit.comboStep,
            damage: hit.damage,
            target: hit.target,
            first: true,
          }
        : hit;
    step.capture = true;
    step.expect = {
      tick,
      boss: { kind: boss.kind, charge: boss.charge, phase: boss.phase, hp: boss.hp },
      player: { polarity: p.world.fighter.polarity, locked: boss.id },
      ...(event ? { events: [{ ...event }] } : {}),
    };
  }
  // 통로 전투를 끝낸 검 색에 관계없이 첫 백색 빔을 받는다.
  if (p.world.fighter.polarity === 'black') p.act(10, [], ['switch']);
  frame(211, ['guard']);
  frame(247);
  frame(251, ['guard']);
  frame(252, ['guard'], [], 'PERFECT_BEAM');
  frame(253, ['guard']);
  frame(353, ['guard']);
  frame(354, ['guard'], [], 'CHARGE_WARNING');
  frame(355, ['guard']);
  frame(383, ['guard']);
  frame(384, [], [], 'CHARGE_START');
  frame(407);
  frame(412, ['guard']);
  frame(413, ['guard'], [], 'ENEMY_PARRIED');
  frame(414);
  frame(421, [], ['attack'], 'MELEE_HIT');
  frame(441);
  frame(448, [], ['attack'], 'MELEE_HIT');
  frame(467);
  frame(477, [], ['attack'], 'MELEE_HIT');
  frame(482);
  frame(483, [], ['switch'], 'POLARITY_SWITCHED');
  frame(486);
  return { seed, mode: 'field', initialSave, steps: p.steps };
}
