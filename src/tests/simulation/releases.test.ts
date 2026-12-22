import { expect, it } from 'vitest';
import { control } from '../../simulation/controls';
import { room } from './room';

it('백 2콤보에서 흑 록온은 발사 색과 처치 기록을 보존하고 흑 처치 때만 콤보를 바꾼다', () => {
  const { world, fighter, tap, run, events } = room(5);
  fighter.gauge = 100;
  world.pattern.enemy.hp = 240;
  world.rewards.combo = { count: 2, polarity: 'white' };
  tap(control.lock);
  tap(control.ranged);
  run();
  expect(events).toContainEqual(
    expect.objectContaining({
      type: 'FIRE_HOMING_BARRAGE',
      castPolarity: 'white',
      preferredColor: 'black',
      targets: [1, 1, 1, 1, 1, 1],
    }),
  );
  expect(world.rewards.combo).toEqual({ count: 2, polarity: 'white' });
  expect(world.rewards.resonance).toBe(0);
  expect(fighter.gauge).toBe(0);
  expect(fighter.stamina).toBe(100);
  run(11);
  tap(control.switch);
  run(32);
  expect(fighter.polarity).toBe('black');
  expect(world.rewards.combo).toEqual({ count: 1, polarity: 'black' });
  expect(world.rewards.resonance).toBe(100);
  expect(events.filter((e) => e.type === 'DEFEATED')).toHaveLength(1);
});

it('화면 밖 표적은 예약하지 않고 남은 유도탄은 피해 없이 사라진다', () => {
  const { world, fighter, tap, run, events } = room(5);
  fighter.gauge = 100;
  world.yaw = Math.PI;
  tap(control.ranged);
  run(20);
  expect(events).toContainEqual(
    expect.objectContaining({
      type: 'FIRE_HOMING_BARRAGE',
      targets: [null, null, null, null, null, null],
    }),
  );
  expect(world.releases.shots.count).toBe(0);
  expect(world.enemies.every((enemy) => enemy.hp === enemy.maxHp)).toBe(true);
});

it('같은 틱의 근접 처치는 ID 순서로 한 번씩 지급한다', () => {
  const { world, tap, run, events } = room();
  for (const enemy of world.enemies) {
    enemy.x = 0;
    enemy.z = -2;
    enemy.hp = 20;
  }
  tap(control.attack);
  run(50);
  expect(events.filter((e) => e.type === 'DEFEATED').map((e) => e.target)).toEqual([1, 2, 3, 4]);
  expect(world.rewards).toMatchObject({ combo: { count: 0 }, heals: 1, resonance: 550 });
  expect(world.fighter.gauge).toBe(15);
});

it('F 시전 중 피격은 피해 60%와 경직 면역, 빗나간 뒤에는 전체 피해로 돌아간다', () => {
  const { world, fighter, tap, run } = room(5);
  const shot = () => world.barrage.shots.spawn('black', 0, 1.1, 5, 0, 0, 0);
  fighter.gauge = 100;
  shot();
  tap(control.melee);
  run(18);
  expect(fighter.hp).toBe(88);
  expect(fighter.snapshot().kind).toBe('RELEASE_MELEE');
  shot();
  run();
  expect(fighter.hp).toBe(68);
  expect(fighter.snapshot()).toEqual({ kind: 'RELEASE_RECOVERY', remaining: 0.4 });
});

it('같은 색 F는 한 번만 피해를 주고 강인도를 깎아 전조를 끊는다', () => {
  const { world, fighter, tap, run, events } = room();
  world.pattern.enemy.polarity = 'white';
  world.pattern.charge = 'warning';
  fighter.gauge = 100;
  tap(control.melee);
  run(20);
  expect(world.pattern.enemy.hp).toBe(20);
  expect(world.pattern.enemy.groggyUntil).toBeGreaterThan(world.tick);
  expect(world.pattern.charge).toBe('return');
  expect(events.filter((e) => e.type === 'SLASH_HIT')).toHaveLength(1);
});

it('게이지가 100 미만이면 두 해방 모두 자원을 그대로 둔다', () => {
  for (const button of [control.melee, control.ranged]) {
    const { fighter, events, tap, run } = room();
    fighter.gauge = 99.9;
    tap(button);
    run();
    expect(events.map((e) => e.type)).toEqual(['RELEASE_DENIED']);
    expect(fighter.gauge).toBe(99.9);
    expect(fighter.action.kind).toBe('LOCOMOTION');
  }
});

it('전투 중 재시작하면 날아가던 유도탄과 보상을 초기화한다', () => {
  const { world, fighter, tap, run } = room(5);
  fighter.gauge = 100;
  world.rewards.combo = { polarity: 'black', count: 1 };
  tap(control.ranged);
  run(5);
  expect(world.releases.shots.count).toBe(6);
  tap(control.restart);
  run(50);
  expect(world.releases.shots.count).toBe(0);
  expect(world.rewards.combo).toEqual({ count: 0 });
  expect(world.pattern.enemy.hp).toBe(260);
  expect(world.fighter.gauge).toBe(0);
});
