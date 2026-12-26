import assert from 'node:assert/strict';
import { newJourney } from '../../../src/domain/progression/journey';
import { fight } from './boss';
import { travel } from './encounter';
import { Pilot } from './pilot';

// 선돌지기를 처치한 자리에서 뒤돌아 문 안쪽과 상인방 아래를 지나 출발 쪽으로 돌아간다.
export function gateReturn(turn = false) {
  const seed = 2026;
  const p = new Pilot(newJourney(seed));
  p.act(1, [], ['confirm']);
  p.checkpoint(true);
  travel(p, 0, 1);
  travel(p, 1, 3);
  travel(p, 3, 4);
  assert(fight(p, p.field.monolith, 'melee', 8));
  for (const step of p.steps) delete step.capture;
  p.checkpoint(true);
  for (const ticks of [1, 38, 40]) {
    p.act(ticks, ['turnRight']);
    p.checkpoint(true);
  }
  p.act(1);
  p.checkpoint(true);
  // 카메라만 살짝 들어 기둥과 상부 장식을 같은 화면에 놓는다.
  p.steps.at(-1)!.input!.push({ kind: 'pointer', x: 640, y: 245 });
  for (const ticks of [80, 80, 45, 15, 4]) {
    p.act(ticks, ['forward']);
    p.checkpoint(true);
  }
  if (turn) {
    // 3671틱, 문 평면에서 1cm 가량 앞에 멈춘 뒤 양쪽 기둥을 본다.
    p.act(1);
    p.checkpoint(true);
    for (const x of [730, 820, 925, 1033, 1090, 1240, 640, 550, 460, 355, 247, 190, 40, 640]) {
      p.steps.push({
        ticks: 1,
        capture: true,
        input: [{ kind: 'pointer', x, y: 245 }],
        expect: {
          player: { moving: false, airborne: false },
          journey: { bosses: { monolith: true } },
        },
      });
    }
    return { seed, mode: 'field', scene: 'episode', steps: p.steps };
  }
  for (const ticks of [1, 1, 1, 1, 32]) {
    p.act(ticks, ['forward']);
    p.checkpoint(true);
  }
  p.act(1);
  p.checkpoint(true);
  assert(p.world.z > -170 && Math.abs(p.world.x) < 1 && p.campaign.data.bosses.monolith);
  return { seed, mode: 'field', scene: 'episode', steps: p.steps };
}
