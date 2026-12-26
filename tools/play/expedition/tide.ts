import assert from 'node:assert/strict';
import { singleChapter } from './episode';
import type { DeviceInput } from '../protocol';
import type { ScenarioStep } from '../scenario';
import { checkpoint } from './checkpoint';

// 결투 기록과 같이 시작하되 첫 탄을 보낸 뒤 표적 고정을 풀고 해안 쪽으로 돌아선다.
export function returningVolley(dodge: boolean, left = false) {
  const initialSave = checkpoint(2, 'hard', 'threshold');
  const steps: ScenarioStep[] = [];
  type Key = Extract<DeviceInput, { kind: 'key' }>['code'];
  const key = (code: Key, down: boolean) => ({ kind: 'key' as const, code, down });
  const guard = (down: boolean) => ({ kind: 'button' as const, button: 'right' as const, down });
  const turn = left ? 'ArrowLeft' : 'ArrowRight';
  const roll = left ? 'KeyA' : 'KeyD';
  const lock = [key('Tab', true), key('Tab', false)];
  let tick = 0;
  function until(end: number, input: ScenarioStep['input'] = [], hp?: number) {
    steps.push({
      ticks: end - tick,
      input,
      capture: true,
      ...(hp === undefined ? {} : { expect: { player: { hp } } }),
    });
    tick = end;
  }
  until(1, [], 180);
  until(481, [key('KeyW', true)]);
  until(491, [key('KeyW', false), ...lock]);
  until(547, [key('KeyW', true)]);
  until(587);
  until(619, [key('KeyW', false), guard(true)]);
  until(627, [guard(false), key('KeyW', true)]);
  until(659, [key('KeyW', false), guard(true)], 180);
  until(666, [guard(false), ...lock, key(turn, true)]);
  until(667);
  until(668);
  until(686, [key('KeyW', true)], 166);
  until(702);
  until(708, [key(turn, false)]);
  until(709);
  until(735);
  until(742, [key('KeyW', false)]);
  // 옆으로 구르면 746틱에 백탄을 피한다. 그대로 서 있으면 752틱에 10 피해를 입는다.
  until(743, dodge ? [key(roll, true), key('KeyV', true)] : []);
  until(746, dodge ? [key('KeyV', false), key(roll, false)] : [], 166);
  until(752, [], dodge ? 166 : 156);
  until(758, [], dodge ? 166 : 156);
  return { seed: initialSave.seed, mode: 'field', initialSave, steps };
}

// 본선의 문 앞 비석까지 같은 경로로 온 뒤 첫 귀환탄을 향해 시점을 돌린다.
export function coastTide() {
  const route = singleChapter(2026, false, 2);
  let entry = -1;
  for (const [index, step] of route.steps.entries()) {
    const field = step.expect?.['field'];
    if (field && typeof field === 'object' && !Array.isArray(field) && field['site'] === 9)
      entry = index;
  }
  assert(entry > 0, '검은돌가 문 앞 비석');
  // 첫 입력 한 틱은 문 앞 비석의 상태를 읽는 구간이다.
  route.steps.splice(entry + 1, route.steps.length, ...returningVolley(true).steps.slice(1));
  return route;
}
