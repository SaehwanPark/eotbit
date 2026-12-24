import { expect, it } from 'vitest';
import { combatMetrics } from '../../tools/play/metrics';
import { Fighter } from '../simulation/fighter';

it('흡수·공격·연계의 단위를 섞지 않고 피해를 준 접촉만 집계한다', () => {
  const fields = { tick: 1, source: 'projectile', damage: 0, stamina: 100, gauge: 8 } as const;
  const m = combatMetrics([
    { ...fields, type: 'ABSORB' },
    { ...fields, type: 'PERFECT_ABSORB' },
    { ...fields, type: 'HIT', damage: 8 },
    { ...fields, type: 'PIERCE', damage: 2.2 },
    { tick: 2, type: 'BOSS_CHAIN', boss: 'monolith', pattern: '돌격' },
    { tick: 2, type: 'SLASH', castPolarity: 'black' },
    {
      tick: 3,
      type: 'FIRE_HOMING_BARRAGE',
      castPolarity: 'white',
      preferredColor: 'black',
      targets: [],
    },
  ]);
  expect(m).toMatchObject({
    hits: 2,
    damage: 10,
    chains: 1,
    releases: 2,
    melee: 1,
    ranged: 1,
    absorbs: 1,
    perfect: 1,
    weak: 0,
  });
});

it('예비 충전과 현재 검의 초과량은 각각 한 번 합산한다', () => {
  const f = new Fighter(() => {});
  f.storeCharge('white', 108);
  f.storeCharge('black', 112);
  expect(f.overflow).toBe(20);
  expect(f.gauge).toBe(100);
  expect(f.absorbed).toBe(0);
});
