import type { ScenarioStep } from '../scenario';

// 두 바닥에서 같은 제자리 점화와 짧은 이동으로 투영한 검의 방향·길이·색을 확인한다.
export function wetBlade(field: boolean) {
  const steps: ScenarioStep[] = [];
  function add(ticks: number, polarity: 'white' | 'black', input: ScenarioStep['input'] = []) {
    steps.push({ ticks, capture: true, input, expect: { player: { hp: 100, polarity } } });
  }
  const toggle = { kind: 'key', code: 'ShiftLeft' } as const;
  const change = [
    { ...toggle, down: true },
    { ...toggle, down: false },
  ];
  const start = { kind: 'key', code: 'Enter' } as const;
  const walk = { kind: 'key', code: 'KeyW' } as const;
  add(
    1,
    'white',
    field
      ? [
          { ...start, down: true },
          { ...start, down: false },
        ]
      : [],
  );
  add(15, 'white');
  add(1, 'black', change);
  add(2, 'black');
  add(2, 'black');
  add(12, 'black');
  add(6, 'black', [{ ...walk, down: true }]);
  add(6, 'black');
  add(15, 'black', [{ ...walk, down: false }]);
  add(1, 'white', change);
  add(4, 'white');
  add(15, 'white');
  return {
    seed: 2026,
    ...(field ? { mode: 'field', scene: 'episode' } : { mode: 'training' }),
    steps,
  };
}
