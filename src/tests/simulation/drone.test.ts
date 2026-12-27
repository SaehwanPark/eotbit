import { expect, it } from 'vitest';
import { room } from './room';

// 훈련장의 검은 기체도 중앙에 백탄을 두고 흑탄을 함께 쏜다.
it('첫 입력 뒤 조준 예정 시점과 실제 부채꼴 가운데 탄의 색이 일치한다', () => {
  const { world, events } = room(5);
  const pattern = world.pattern;
  expect(pattern.upcomingVolley(40)).toBeUndefined();
  pattern.start(41);
  for (const [tick, polarity, colors] of [
    [130, 'white', [0, 1, 0, 1, 0]],
    [142, 'white', [0]],
    [208, 'black', [1, 0, 1, 0, 1]],
    [730, 'white', [0, 1, 0, 1, 0]],
  ] as const) {
    expect(pattern.upcomingVolley(tick - 2)).toEqual({
      ticks: 2,
      polarity,
      fan: (colors.length - 1) / 2,
    });
    world.tick = tick;
    const shots = world.barrage.shots;
    shots.count = 0;
    pattern.update(world);
    expect(events.at(-1)).toMatchObject({ tick, type: 'VOLLEY', polarity });
    expect(Array.from(shots.black.subarray(0, shots.count))).toEqual(colors);
    expect(pattern.enemy.polarity).toBe('black');
  }
  pattern.reset();
  expect(pattern.upcomingVolley(731)).toBeUndefined();
});

it('경직 중 발사 준비와 실제 사격을 모두 건너뛴다', () => {
  const { world, events } = room();
  const pattern = world.pattern;
  pattern.start(1);
  pattern.enemy.groggyUntil = 100;
  world.tick = 90;
  expect(pattern.upcomingVolley(world.tick)).toBeUndefined();
  pattern.update(world);
  expect(world.barrage.shots.count).toBe(0);
  expect(events).toHaveLength(0);
  expect(pattern.upcomingVolley(100)).toEqual({ ticks: 2, polarity: 'white', fan: 0 });
});
