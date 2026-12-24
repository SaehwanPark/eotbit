import { expect, it } from 'vitest';
import { control } from '../../simulation/controls';
import { HitStop } from '../../simulation/fixedLoop';
import { cueFor } from '../../shell/audio/cues';
import { room } from './room';

it.each([
  ['white', 'sear', 0.045, 0.09],
  ['black', 'rebound', 0.035, 0.075],
] as const)(
  '%s 검을 휘두를 때 첫 접촉만 멈추고 3격의 정지가 더 길다',
  (color, cue, quick, finish) => {
    const { world, events, tap, run } = room();
    if (color === 'black') {
      tap(control.switch);
      run();
    }
    const other = world.enemies[1]!;
    other.x = 1.2;
    other.z = -1.8;
    other.hp = 200;
    const stop = new HitStop();
    const lengths = [],
      sounds = [];
    for (const duration of [27, 26, 39]) {
      tap(control.attack);
      run(duration);
      for (const hit of events.splice(0)) {
        stop.register(hit);
        if (hit.type === 'MELEE_HIT') {
          lengths.push(stop.consume());
          sounds.push(cueFor(hit));
        }
      }
    }
    expect(lengths).toEqual([quick, 0, quick, 0, finish, 0]);
    expect(sounds).toEqual([cue, null, cue, null, cue, null]);
    expect(world.enemies[0]!.z).toBe(-2.5);
    expect(world.enemies[0]!.forceZ).toBeLessThan(0);
  },
);

it('헛스윙과 유도탄에는 정지가 없고 동색 접촉은 짧게 멈춘다', () => {
  const { world, tap, run, events } = room(5);
  const stop = new HitStop();
  tap(control.attack);
  run(46); // 헛스윙의 연계 유예까지 보내고 다시 1격을 친다.
  for (const event of events.splice(0)) stop.register(event);
  expect(stop.consume()).toBe(0);
  world.z = 0;
  tap(control.switch);
  run();
  tap(control.attack);
  run(8);
  const hit = events.find((e) => e.type === 'MELEE_HIT');
  if (hit?.type !== 'MELEE_HIT') throw Error('동색 적중 필요');
  stop.register(hit);
  expect(stop.consume()).toBe(0.035);
  expect(hit.comboStep).toBe(1);
  expect(cueFor(hit)).toBe('rebound');
  expect(cueFor(hit, true)).toBe('blackCut');
  for (let i = 0; i < 6; i++) stop.register({ ...hit, type: 'HOMING_HIT' });
  expect(stop.consume()).toBe(0);
});

it.each([
  [0, -1, 0],
  [1, 0, Math.PI / 2],
  [-1, 0, -Math.PI / 2],
  [0, 1, Math.PI],
] as const)('입사 방향 (%i,%i)은 위치와 행동을 잠그지 않는다', (dx, dz, angle) => {
  const { world, tap, run, fighter } = room();
  world.barrage.shots.spawn('black', dx, 1.1, dz, -48 * dx, 0, -48 * dz);
  run();
  expect(fighter.reaction?.angle).toBeCloseTo(angle);
  expect(fighter.hp).toBe(80);
  expect([world.x, world.z]).toEqual([0, 0]);
  tap(control.attack);
  run();
  expect(fighter.action.kind).toBe('ATTACK');
});

it.each([0, 84])('사망 후 %i틱에 복귀하면 낙검음과 자세가 남지 않는다', (delay) => {
  const { world, events, tap, run, fighter } = room();
  fighter.hp = 1;
  tap(control.attack);
  world.barrage.shots.spawn('black', 0, 1.1, -1, 0, 0, 48);
  run();
  expect(fighter.hp).toBe(0);
  expect(fighter.action.kind).toBe('LOCOMOTION');
  run(delay);
  tap(control.restart);
  run(90);
  expect(events.filter((e) => e.type === 'BLADE_DROP').map((e) => e.tick)).toEqual(
    delay ? [55] : [],
  );
  expect(world.fighter.hp).toBe(100);
  expect(world.fighter.reaction).toBeNull();
});
