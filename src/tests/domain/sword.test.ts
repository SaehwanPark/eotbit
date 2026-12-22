import { describe, expect, it } from 'vitest';
import { switchSword, type PlayerAction } from '../../domain/combat/player';
import { damageScale } from '../../domain/combat/polarity';
import { beginRelease, preferredColor } from '../../domain/combat/release';
import { seconds } from '../../domain/shared/units';

const sword = { polarity: 'white', switchCooldown: seconds(0) } as const;
const idle = { kind: 'LOCOMOTION' } as const;
const attack = { kind: 'ATTACK', phase: 'recovery', comboStep: 3, sinceHit: seconds(0) } as const;
const view = {
  locked: 'black',
  combo: { count: 2, polarity: 'white' },
  visible: { white: true, black: true },
} as const;

describe('검 전환', () => {
  it('동색 1배, 반대 색 2배에서 최대 3배까지 적용한다', () => {
    expect(damageScale('white', 'white', 1)).toBe(1);
    expect(damageScale('white', 'black')).toBe(2);
    expect(damageScale('black', 'white', 2)).toBe(3);
  });
  it.each(['startup', 'active'] as const)('%s 중에는 적중 기록이 있어도 잠긴다', (phase) => {
    expect(switchSword({ ...sword, action: { ...attack, phase } })).toBeNull();
  });
  it.each([0, 0.2])('적중 후 %s초 후딜에서는 전환으로 행동 가능 상태가 된다', (sinceHit) => {
    expect(switchSword({ ...sword, action: { ...attack, sinceHit: seconds(sinceHit) } })).toEqual({
      type: 'POLARITY_SWITCHED',
      to: 'black',
      isRhythm: true,
      action: idle,
      staminaGain: 12,
      cooldown: 0.3,
    });
  });
  it.each([null, seconds(0.201)])(
    '미적중이나 창 만료 시 후딜과 스태미나를 유지한다',
    (sinceHit) => {
      const action = { ...attack, sinceHit };
      expect(switchSword({ ...sword, action })).toMatchObject({
        to: 'black',
        isRhythm: false,
        staminaGain: 0,
        action,
      });
    },
  );
  it('리듬 전환으로도 쿨타임을 무시할 수 없다', () => {
    expect(switchSword({ ...sword, action: attack, switchCooldown: seconds(1 / 60) })).toBeNull();
  });
});

describe('기본 해방', () => {
  it('E의 발동 색과 우선 색은 독립적이다', () => {
    expect(beginRelease(idle, 'white', 100, { kind: 'ranged', view })).toMatchObject({
      type: 'FIRE_HOMING_BARRAGE',
      castPolarity: 'white',
      preferredColor: 'black',
      count: 6,
      gaugeCost: 100,
    });
    expect(preferredColor('white', { ...view, locked: null })).toBe('white');
    expect(preferredColor('white', { ...view, visible: { white: true, black: false } })).toBe(
      'white',
    );
    expect(preferredColor('white', { ...view, locked: null, combo: { count: 0 } })).toBe('black');
  });
  it('F는 잔여 게이지 전량을 쓰고 슈퍼아머와 빗나간 후딜을 준다', () => {
    expect(beginRelease(idle, 'black', 100, { kind: 'melee' })).toMatchObject({
      type: 'SLASH',
      castPolarity: 'black',
      gaugeCost: 100,
      resetRecoveryDelay: true,
      power: 2,
      superArmor: true,
      damageTaken: 0.6,
      missRecovery: 0.4,
    });
  });
  it('게이지 미달이나 다른 행동 중에는 발동하지 않는다', () => {
    const use = (action: PlayerAction, gauge: number) =>
      beginRelease(action, 'black', gauge, { kind: 'melee' });
    expect(use(idle, 99.9)).toBeNull();
    expect(use(attack, 100)).toBeNull();
  });
});
