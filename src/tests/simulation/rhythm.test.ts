import { expect, it } from 'vitest';
import { initialBuild } from '../../domain/progression/growth';
import { control } from '../../simulation/controls';
import { Fighter } from '../../simulation/fighter';
import { room } from './room';

it.each([1, 2, 3])('%i격의 마지막 판정에 처음 맞혀도 12틱까지만 회복을 끊는다', (step) => {
  for (const since of [12, 13]) {
    const { world, fighter, tap, run, events } = room(5);
    for (const duration of [27, 26].slice(0, step - 1)) {
      tap(control.attack);
      run(duration);
    }
    tap(control.attack);
    run(step === 3 ? 14 : 10);
    expect(fighter.rhythmReady).toBe(false);
    const enemy = world.pattern.enemy;
    enemy.z = world.z - 2;
    run();
    const hit = world.tick;
    expect(fighter.snapshot()).toMatchObject({ comboStep: step, phase: 'active', sinceHit: 0 });
    expect(fighter.rhythmReady).toBe(false);
    expect(fighter.rhythmCueReady).toBe(false);
    run(since - 1);
    const success = since === 12;
    expect(fighter.rhythmReady).toBe(true);
    expect(fighter.rhythmCueReady).toBe(success);
    const before = fighter.stamina;
    tap(control.switch);
    run();
    expect(events).toContainEqual({
      type: 'POLARITY_SWITCHED',
      tick: hit + since,
      to: 'black',
      isRhythm: success,
      staminaGain: success ? 12 : 0,
    });
    expect(fighter.action.kind).toBe(success ? 'LOCOMOTION' : 'ATTACK');
    expect(fighter.stamina).toBe(before + (success ? 12 : 0));
  }
});

it('두 번째 표적을 늦게 맞혀도 첫 표적의 전환 기한을 늘리지 않는다', () => {
  const { world, tap, run, events, fighter } = room();
  tap(control.attack);
  run(10);
  Object.assign(world.enemies[1]!, { x: 0.8, z: -1.7 });
  run(9);
  expect(events.filter((e) => e.type === 'MELEE_HIT').map((e) => [e.tick, e.first])).toEqual([
    [7, true],
    [11, false],
  ]);
  expect(fighter.rhythmReady).toBe(true);
  tap(control.switch);
  run();
  expect(fighter.action.kind).toBe('ATTACK');
  expect(fighter.lastRhythm).toBe(-Infinity);
  expect(fighter.lastSwitch).toBe(20);
  expect(fighter.stamina).toBe(86);
});

it('입력 대기와 전환 가능 표시가 실제 전환과 보상을 앞당기지 않는다', () => {
  const { tap, run, fighter, events } = room();
  tap(control.switch);
  run();
  tap(control.attack);
  run(12);
  expect(fighter.snapshot()).toMatchObject({ phase: 'recovery' });
  expect(fighter.rhythmReady).toBe(false);
  tap(control.switch);
  run(5);
  expect(fighter.lastSwitch).toBe(1);
  expect(fighter.rhythmReady).toBe(false);
  expect(fighter.rhythmCueReady).toBe(false);
  run();
  expect(fighter.lastSwitch).toBe(19);
  expect(fighter.lastRhythm).toBe(19);
  expect(events.filter((e) => e.type === 'POLARITY_SWITCHED').map((e) => e.staminaGain)).toEqual([
    0, 12,
  ]);
});

it.each([
  [100, 14],
  [65, 21],
])(
  '기력 %i에서 흡수력 13과 그늘바람의 빛씨을 적용해 실제 증가량 %i만 기록한다',
  (initial, gain) => {
    const { world, run, tap, events } = room();
    const fighter = new Fighter(world.emit, {
      ...initialBuild,
      stats: { ...initialBuild.stats, res: 13 },
      cores: { white: null, black: 'afterimage' },
    });
    world.fighter = fighter;
    fighter.stamina = initial;
    tap(control.attack);
    run(11);
    tap(control.switch);
    run();
    expect(fighter.stamina).toBe(initial - 14 + gain);
    expect(fighter.lastRhythmGain).toBe(gain);
    expect(events).toContainEqual({
      type: 'POLARITY_SWITCHED',
      tick: 12,
      to: 'black',
      isRhythm: true,
      staminaGain: gain,
    });
  },
);
