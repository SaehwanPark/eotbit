import { expect, it } from 'vitest';
import { sceneJourney, setupScene } from '../../app/playScenes';
import { initialBuild } from '../../domain/progression/growth';
import { beat, bridgeLane, dialSector, handTouches, ringBell } from '../../domain/world/capital';
import { GameSave } from '../../shell/storage/gameSave';
import { Controls, control } from '../../simulation/controls';
import { Fighter } from '../../simulation/fighter';
import { createFixedLoop } from '../../simulation/fixedLoop';
import { World, type GameEvent } from '../../simulation/worldRuntime';
import { room } from './room';

function city(name = 'capital') {
  const events: GameEvent[] = [];
  const world = new World(2026, (e) => events.push(e), 'field', sceneJourney(name, 2026));
  setupScene(world, name);
  const input = new Controls(),
    field = world.field!;
  const clock = field.clockwork!;
  function run(ticks = 1) {
    for (let i = 0; i < ticks; i++) world.advance(input);
  }
  return {
    world,
    events,
    input,
    loop: createFixedLoop(() => run()),
    run,
    clock,
    field,
    c: world.campaign!,
  };
}

it.each([24, 30, 60, 120, 144])(
  '초당 %i 프레임에서 일시 정지 전후에도 고정 틱에만 양쪽 지지가 바뀐다',
  (fps) => {
    const { world, field, clock } = city();
    world.z = -9;
    const input = new Controls();
    let frame = 0;
    const loop = createFixedLoop(() => {
      world.advance(input);
      const age = world.tick - 61;
      expect(clock.age).toBe(age);
      const phase = age % 240;
      const side =
        phase < 0 ? null : phase < 60 ? 'left' : phase >= 120 && phase < 180 ? 'right' : null;
      expect(clock.timing.down).toBe(side);
      for (const x of [-2, 2]) {
        expect(field.traversal.surface(world, { x, z: -17 })).toBe(
          (x < 0 ? 'left' : 'right') === side ? -Infinity : 0,
        );
        expect(field.traversal.surface(world, { x, z: -24 })).toBe(0);
      }
    });
    for (; frame < fps * 10; frame++) {
      if (frame === fps * 3) {
        const prev = clock.age;
        for (let i = 0; i < 90; i++) loop(0);
        expect(clock.age).toBe(prev);
      }
      loop(1 / fps);
    }
    expect(world.tick).toBeGreaterThanOrEqual(599);
  },
);
it('첫 예고와 직전 한 박, 종이 없는 셋째 박에도 금빛 선의 끝은 실제 침수와 일치한다', () => {
  for (const age of [-60, -1, 0, 1, 59, 60, 61, 119, 120, 121, 179, 180, 181, 239, 240]) {
    const next = beat(age);
    if (next.warning) expect(beat(age + next.remaining).down).toBe(next.warning);
    expect(next.warning === null || next.down === null).toBe(true);
  }
  expect(beat(-60)).toEqual({ phase: 180, down: null, warning: 'left', remaining: 60 });
  expect(beat(119).warning).toBe('right');
  expect(beat(120).down).toBe('right');
  expect(ringBell(120, false)).toBe(true);
  expect(ringBell(120, true)).toBe(false);
  const { world, clock, run, field } = city('clock');
  run(180);
  expect(field.eclipse.phase).toBe(2);
  expect(clock.timing.warning).toBe('right');
  run();
  expect(clock.soundedAt).not.toBe(world.tick);
  expect(field.traversal.surface(world, { x: 8, z: -470 })).toBe(-Infinity);
  expect(field.traversal.surface(world, { x: 0, z: -470 })).toBe(0);
});
it('침수 칸과 고정석을 구별하고 방금 지나온 고정 지붕에 착지한다', () => {
  const { world, clock, run, events } = city();
  world.z = -12;
  world.x = -2;
  run(40);
  world.z = -18;
  run(20);
  expect(clock.age).toBe(-1);
  expect(world.fighter.airborne).toBe(false);
  run();
  expect(world.fighter.airborne).toBe(true);
  run(55);
  expect(world.z).toBe(-12);
  expect(world.fighter.hp).toBe(world.fighter.stats.maxHp * 0.85);
  expect(events.filter((e) => e.type === 'RETRY')).toHaveLength(1);
  expect(bridgeLane({ x: 0, z: -24 })).toBe('fixed');
});
it('톱니를 고정한 저장에서만 서쪽 지름길이 열리고 본선은 계속 잠긴다', () => {
  const { world, run, field, c, input } = city();
  Object.assign(world, { x: 4, z: -218 });
  const road = { x: -85, z: -127 };
  expect(field.clockwork!.causeway(world, road)).toBe(false);
  c.update({ bosses: { monolith: true, eclipse: false } });
  input.set(control.interact, true);
  run();
  let raw: string | null = null;
  const storage = () => ({
    getItem: () => raw,
    setItem: (_: string, s: string) => {
      raw = s;
    },
  });
  expect(new GameSave(storage).write(c.snapshot())).toBe(true);
  const saved = new GameSave(storage).read()!;
  const next = new World(2026, () => {}, 'field', saved);
  expect(next.field!.clockwork!.causeway(next, road)).toBe(true);
  Object.assign(next, { x: 0, z: -9 });
  for (let i = 0; i < 61; i++) next.advance(new Controls());
  expect(next.field!.clockwork!.timing.down).toBe('left');
});
it('회전 바늘은 황금 발판 중앙과 점프한 발을 피하고 한 번만 맞힌다', () => {
  expect(handTouches(-1, 0, -10)).toBe(false);
  expect(handTouches(120, 11, 0)).toBe(true);
  expect(handTouches(120, 11, 0.54)).toBe(false);
  expect(dialSector(3.99, 0, 22)).toBeNull();
  const { world, clock } = city('clock');
  clock.zone = 'eclipse';
  clock.age = 120;
  world.x = 10;
  world.z = -470;
  const f = world.fighter,
    hp = f.hp;
  world.ground = 0.65;
  clock.hand(world);
  expect(f.hp).toBe(hp);
  world.ground = 0;
  clock.hand(world);
  clock.hand(world);
  expect(f.hp).toBe(hp - 18);
});
it.each(['white', 'black'] as const)('금빛씨를 %s 검에 꽂고 백검으로 세 처치를 마친다', (slot) => {
  const { world } = room();
  const f = new Fighter(world.emit, {
    ...initialBuild,
    cores: { ...initialBuild.cores, [slot]: 'gold' },
  });
  world.fighter = f;
  f.hp = 65;
  const e = world.enemies[1]!;
  for (let i = 0; i < 3; i++) world.rewards.onDefeat(world, e);
  expect(f.hp).toBe(slot === 'white' ? 70 : 65);
});
