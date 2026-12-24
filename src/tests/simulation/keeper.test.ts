import { expect, it } from 'vitest';
import { sceneJourney } from '../../app/playScenes';
import { type KeeperStage, keeperCycles } from '../../domain/bosses/keeper';
import { begin, type Difficulty } from '../../domain/progression/difficulty';
import { duels } from '../../domain/progression/practice';
import { waveFloor } from '../../simulation/barrage';
import { Controls } from '../../simulation/controls';
import { World, type GameEvent } from '../../simulation/worldRuntime';

function keeper(stage: KeeperStage, difficulty: Difficulty = 'hard') {
  const events: GameEvent[] = [];
  const data = { ...sceneJourney('complete', 2026)!, rating: begin(difficulty) };
  const w = new World(2026, (e) => events.push(e), 'field', data, duels[stage * 2 - 2]);
  const boss = w.field!.monolith;
  const input = new Controls();
  const until = (tick: number) => {
    while (w.tick < tick) w.advance(input);
  };
  w.fighter.hp = 8000;
  until(2);
  boss.hp = Math.floor(boss.maxHp * 0.55);
  boss.groggyUntil = 45;
  until(3);
  const age = (n: number) => until(boss.extensionAt! + n);
  return { boss, w, events, age, until };
}

it.each([2, 3, 4, 5, 6] as const)(
  '%i장 무방비 종료 뒤 어려움에서만 연계하고 재시작 때 초기화한다',
  (stage) => {
    const easy = keeper(stage, 'easy'),
      normal = keeper(stage, 'normal');
    const { boss, w, events, age, until } = keeper(stage);
    expect(normal.boss.maxHp).toBe(easy.boss.maxHp);
    expect(boss.maxHp).toBe(Math.round(normal.boss.maxHp * 1.2));
    for (const p of [easy, normal]) {
      p.until(222);
      expect(p.boss.extensionAt).toBeNull();
      expect(p.boss.cue).toBe('');
    }
    until(44);
    expect(events.some((e) => e.type === 'BOSS_CHAIN')).toBe(false);
    age(0);
    expect(events.at(-1)?.type).toBe('BOSS_CHAIN');
    expect(boss.cue).not.toBe('');
    const next = boss.extensionAt! + keeperCycles[stage];
    boss.groggyUntil = next + 20;
    until(next + 19);
    expect(boss.cue).toBe('');
    until(next + 260);
    expect(events.filter((e) => e.type === 'BOSS_CHAIN')).toHaveLength(2);
    w.respawn();
    expect(boss.phase).toBe(1);
    expect(boss.extensionAt).toBeNull();
    expect(boss.cue).toBe('');
    expect(boss.refuge).toBeNull();
    expect(boss.bell).toBeNull();
    expect(w.barrage.waves).toHaveLength(0);
  },
);

it('물길지기는 두 마른 바위 중 고리와 같은 쪽에서만 파면이 낮다', () => {
  const { age, boss, w } = keeper(2);
  for (const [n, side] of [
    [64, 1],
    [356, -1],
  ] as const) {
    age(n);
    const wave = w.barrage.waves.at(-1)!;
    const target = boss.refuge!;
    expect(boss.rock).toBe(side);
    expect(waveFloor(wave, target.x, target.ground)).toBeLessThan(target.ground - 0.48);
    expect(waveFloor(wave, wave.x - 10 * side, target.ground)).toBe(target.ground);
  }
  age(516);
  expect(boss.charge).toBe('warning');
});

it('쇠뿔의 재조준은 이동을 따르고 첫 돌진을 쳐내면 취소된다', () => {
  const { w, boss, age } = keeper(3);
  age(18);
  const first = boss.angle;
  w.x += 6;
  age(180);
  expect(boss.charge).toBe('warning');
  expect(boss.angle).not.toBeCloseTo(first);
  expect(boss.angle).toBeCloseTo(Math.atan2(w.x - boss.x, boss.z - w.z));
  const stopped = keeper(3);
  stopped.age(66);
  stopped.boss.groggyUntil = stopped.w.tick + 150;
  stopped.age(216);
  expect(stopped.boss.charge).toBe('idle');
  expect(stopped.boss.cue).toBe('');
  stopped.age(230);
  expect(stopped.events.filter((e) => e.type === 'CHARGE_START')).toHaveLength(1);
});

it('서리종은 두 문양을 먼저 알리고 96틱 간격으로 백·흑 파동을 보낸다', () => {
  const { age, boss, events } = keeper(4);
  age(1);
  expect(boss.bell).toBe('both');
  age(60);
  expect(boss.bell).toBe('black');
  age(156);
  expect(boss.bell).toBeNull();
  expect(events.flatMap((e) => (e.type === 'SHOCKWAVE' ? [e.polarity] : []))).toEqual([
    'white',
    'black',
  ]);
});

it('마지막 근위대는 침수 끝에 조준하고 68틱 뒤 돌진한다', () => {
  const { age, boss, w, events } = keeper(5);
  age(0);
  expect(w.field!.clockwork!.timing.down).toBe('right');
  age(60);
  expect(w.field!.clockwork!.timing.down).toBeNull();
  expect(boss.charge).toBe('warning');
  age(127);
  expect(boss.charge).toBe('warning');
  age(128);
  expect(events.some((e) => e.type === 'CHARGE_START' && e.tick === w.tick)).toBe(true);
});

it('첫 돌풍 뒤 돌아온 고정석은 반대쪽 두 번째 밀치기를 막는다', () => {
  const { age, boss, w, events } = keeper(6);
  age(70);
  expect(boss.gustSide).toBe(1);
  age(134);
  expect(boss.gustSide).toBe(-1);
  expect(w.x).toBeGreaterThan(boss.arena.x + 4);
  w.x = boss.refuge!.x;
  w.z = boss.refuge!.z;
  age(206);
  expect(events.filter((e) => e.type === 'KNOCKBACK')).toHaveLength(1);
});
