import { describe, expect, it } from 'vitest';
import {
  applyDefense,
  resolveDefense,
  type DefenseState,
  type Vitals,
} from '../../domain/combat/defense';
import { entityId, seconds } from '../../domain/shared/units';
import { attributes, initialBuild, type Build } from '../../domain/progression/growth';

const shot = { kind: 'projectile', damage: 20, polarity: 'white' } as const;
const charge = { kind: 'charge', damage: 30, enemyId: entityId(0) } as const;
const beam = {
  kind: 'beam',
  polarity: 'white',
  damagePerSecond: 60,
  dt: seconds(1 / 60),
  contact: { kind: 'entry' },
} as const;
const full = { hp: 100, stamina: 100, maxStamina: 100, gauge: 0 };

function guard(tick: number): DefenseState {
  return {
    action: { kind: 'GUARD', elapsed: seconds(tick / 60) },
    polarity: 'white',
    auraActive: false,
    inGuardArc: true,
  };
}

describe('RMB 가드', () => {
  it.each([0, 10, 0.18 * 60])('%s틱에는 동색 퍼펙트와 색상 무관 패링이 가능하다', (tick) => {
    expect(resolveDefense(guard(tick), shot)).toEqual({
      type: 'PERFECT_ABSORB',
      aura: 0.3,
      damage: 0,
      staminaDelta: 5,
      gaugeDelta: 32,
    });
    expect(resolveDefense({ ...guard(tick), polarity: 'black' }, charge)).toMatchObject({
      type: 'ENEMY_PARRIED',
      enemyId: 0,
      groggy: 2.5,
      damage: 0,
      gaugeDelta: 15,
    });
  });

  it('11틱부터 일반 흡수와 일반 막기로 전환한다', () => {
    expect(resolveDefense(guard(11), shot)).toEqual({
      type: 'ABSORB',
      damage: 0,
      staminaDelta: -6,
      gaugeDelta: 16,
    });
    expect(resolveDefense(guard(11), charge)).toEqual({
      type: 'BLOCK',
      damage: 9,
      staminaDelta: -35,
      gaugeDelta: 0,
    });
  });

  it('오라의 후방 추가 흡수는 재발동하지 않고 반대 색에는 적용되지 않는다', () => {
    const back = { ...guard(3), inGuardArc: false };
    expect(resolveDefense(back, shot).type).toBe('HIT');
    expect(resolveDefense({ ...back, auraActive: true }, shot)).toEqual({
      type: 'AURA_ABSORB',
      damage: 0,
      gaugeDelta: 16,
      staminaDelta: 0,
    });
    expect(resolveDefense({ ...back, auraActive: true }, { ...shot, polarity: 'black' }).type).toBe(
      'HIT',
    );
  });

  it('반대 색은 누른 순간에도 피해가 55% 관통하며 0에 닿으면 탈진한다', () => {
    const guardBlack = { ...guard(0), polarity: 'black' } as const;
    const pierce = resolveDefense(guardBlack, shot);
    expect(pierce.type).toBe('PIERCE');
    expect(applyDefense({ ...full, stamina: 35 }, pierce)).toMatchObject({
      hp: 89,
      stamina: 0,
      gauge: 0,
      guardBreak: { remaining: 1, recoveryDelay: 0.8 },
    });
    expect(resolveDefense(guardBlack, beam)).toMatchObject({
      type: 'PIERCE',
      damage: 0.55,
      gaugeDelta: 0,
    });
  });

  it('자원 상한과 체력 하한을 지킨다', () => {
    const result = applyDefense({ ...full, gauge: 99 }, resolveDefense(guard(0), shot));
    expect(result).toMatchObject({
      stamina: 100,
      gauge: 100,
      gained: 32,
      overflow: 31,
      guardBreak: null,
    });
    const hit = resolveDefense({ ...guard(0), action: { kind: 'LOCOMOTION' } }, shot);
    expect(applyDefense({ ...full, hp: 1 }, hit).hp).toBe(0);
  });

  it('회피 0.25초의 끝부터 다시 피격되며 F 시전 중에는 40% 경감한다', () => {
    const dodge = (elapsed: number) =>
      resolveDefense(
        {
          ...guard(0),
          action: { kind: 'DODGE', isStep: true, elapsed: seconds(elapsed) },
        },
        shot,
      );
    expect(dodge(14 / 60).type).toBe('EVADE');
    expect(dodge(0.25).damage).toBe(20);
    expect(
      resolveDefense(
        { ...guard(0), action: { kind: 'RELEASE_MELEE', castPolarity: 'white' } },
        shot,
      ).damage,
    ).toBe(12);
  });
});

describe('빔 접촉', () => {
  it('저스트 진입 보너스는 한 번뿐이며 0.5초부터 소모한다', () => {
    expect(resolveDefense(guard(0), beam)).toMatchObject({
      type: 'PERFECT_BEAM',
      staminaDelta: 0,
      gaugeDelta: 32.8,
    });
    const sustain = (tick: number) =>
      resolveDefense(guard(tick), {
        ...beam,
        contact: { kind: 'sustain', sincePerfect: seconds(tick / 60) },
      });
    expect(sustain(1)).toMatchObject({ type: 'ABSORB_BEAM', staminaDelta: 0, gaugeDelta: 0.8 });
    expect(sustain(29).staminaDelta).toBe(0);
    expect(sustain(30).staminaDelta).toBeCloseTo(-28 / 60);
  });

  const threshold: Build = {
    ...initialBuild,
    stats: { ...initialBuild.stats, vit: 14, end: 14, res: 13 },
    saber: 1,
    cores: { white: 'guardian', black: null },
  };
  it.each([
    [0, 330, initialBuild],
    [11, 300, initialBuild],
    [0, 620, threshold],
    [11, 590, threshold],
  ] as const)('가드 %d틱에 시작하면 풀 스태미나에서 %d틱에 탈진한다', (start, limit, build) => {
    const stats = attributes(build);
    const { maxStamina } = stats;
    let vitals: Vitals = { ...full, stamina: maxStamina, maxStamina };
    for (let t = 0; t < limit; t++) {
      const event = resolveDefense(guard(start + t), {
        ...beam,
        contact:
          t === 0
            ? beam.contact
            : { kind: 'sustain', sincePerfect: start === 0 ? seconds(t / 60) : null },
      });
      const result = applyDefense(vitals, event, beam.dt, stats, build.cores.white);
      expect(result.guardBreak !== null).toBe(t === limit - 1);
      vitals = result;
    }
    expect(vitals).toMatchObject({ hp: 100, stamina: 0, gauge: 100 });
  });
});

it('빔 게이지가 0.4씩 누적되어 100이 되면 잔여 소수점 때문에 해방이 막히지 않는다', () => {
  const impact = resolveDefense(guard(20), beam);
  let vitals: Vitals = { ...full, gauge: 80 };
  for (let i = 0; i < 50; i++) vitals = applyDefense(vitals, impact, beam.dt);
  expect(vitals.gauge).toBe(100);
});
