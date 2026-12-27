import type { DeviceInput } from '../protocol';
import type { ScenarioStep } from '../scenario';

// 각 단의 첫 적중으로부터 후딜 첫 틱에서 유예 밖 첫 틱까지 입력을 한 틱씩 늦춘다.
export function strokeWindow(dodge = false) {
  const steps: ScenarioStep[] = [];
  type Key = Extract<DeviceInput, { kind: 'key' }>['code'];
  const key = (code: Key, down: boolean) => ({ kind: 'key' as const, code, down });
  const tap = (code: Key) => [key(code, true), key(code, false)];
  const attack = [true, false].map((down) => ({
    kind: 'button' as const,
    button: 'left' as const,
    down,
  }));
  const run = [key('KeyW', true), key('KeyV', true)];
  const slash = [key('KeyW', false), key('KeyV', false), ...attack];
  // 원래 재점화 기록은 회피한 한 틱 뒤 재시작한다. 네 방향과 제자리 회피를 끝까지 잇는다.
  if (dodge) {
    for (const direction of [null, 'KeyW', 'KeyA', 'KeyS', 'KeyD'] as const) {
      if (steps.length) steps.push({ ticks: 1, input: tap('KeyR') });
      steps.push(
        { ticks: 35, input: run },
        { ticks: 11, input: slash },
        {
          ticks: 1,
          input: tap('ShiftLeft'),
          capture: true,
          expect: { events: [{ type: 'POLARITY_SWITCHED', isRhythm: true, staminaGain: 12 }] },
        },
        {
          ticks: 1,
          input: [...(direction ? [key(direction, true)] : []), ...tap('KeyV')],
          capture: true,
          expect: { player: { action: { kind: 'DODGE' } } },
        },
        { ticks: 12, input: direction ? [key(direction, false)] : [], capture: true },
        { ticks: 24, capture: true },
      );
    }
    return { seed: 2026, mode: 'training', steps };
  }
  for (const swing of [1, 2, 3]) {
    for (let age = swing === 3 ? 6 : 5; age <= 13; age++) {
      if (steps.length) steps.push({ ticks: 1, input: tap('KeyR') });
      if (swing === 1) {
        steps.push({ ticks: 35, input: run }, { ticks: 7, input: slash });
      } else {
        steps.push(
          { ticks: 18, input: [key('KeyA', true)] },
          { ticks: 46, input: [key('KeyA', false), ...run] },
          { ticks: 27, input: slash },
          { ticks: swing === 2 ? 7 : 26, input: attack },
        );
        if (swing === 3) steps.push({ ticks: 10, input: attack });
      }
      steps.push(
        { ticks: age - 1 },
        {
          ticks: 1,
          input: tap('ShiftLeft'),
          capture: true,
          expect: {
            events: [
              { type: 'POLARITY_SWITCHED', isRhythm: age <= 12, staminaGain: age <= 12 ? 12 : 0 },
            ],
            player: { polarity: 'black', action: { kind: age === 13 ? 'ATTACK' : 'LOCOMOTION' } },
          },
        },
        { ticks: 16 },
      );
    }
  }
  return { seed: 2026, mode: 'training', steps };
}
