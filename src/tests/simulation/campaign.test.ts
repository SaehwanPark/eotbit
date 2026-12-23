import { expect, it } from 'vitest';
import { newJourney, type Journey } from '../../domain/progression/journey';
import { control, Controls, type Control } from '../../simulation/controls';
import { World, type GameEvent } from '../../simulation/worldRuntime';

function start(save: Journey) {
  const events: GameEvent[] = [];
  const world = new World(save.seed, (e) => events.push(e), 'field', save);
  const input = new Controls();
  function tap(key?: Control) {
    if (key) input.set(key, true);
    world.advance(input);
    if (key) input.set(key, false);
  }
  function fall() {
    world.fighter.hp = 10;
    world.barrage.shots.spawn('white', world.x, world.ground + 1.1, world.z, 0, 0, 0);
    tap();
    expect(world.fighter.hp).toBe(0);
  }
  return { world, campaign: world.campaign!, tap, events, fall };
}

it('레벨 비용을 한 번만 쓰며 비석에서 나온 뒤 최대 체력과 회복량을 적용한다', () => {
  const { world, campaign, tap, events } = start({ ...newJourney(0), resonance: 200, heals: 1 });
  tap(control.interact);
  tap(control.confirm);
  tap(control.confirm);
  expect(campaign.message).toBe('울림이 부족합니다');
  expect(campaign.snapshot()).toMatchObject({ resonance: 0, build: { stats: { vit: 11 } } });
  tap(control.close);
  expect(world.fighter.hp).toBe(110);
  tap(control.heal);
  expect(world.rewards.heals).toBe(1);
  world.fighter.hp = 50;
  tap(control.heal);
  tap(control.heal);
  expect(world.fighter.hp).toBe(96);
  expect(world.rewards.heals).toBe(0);
  expect(events.filter((e) => e.type === 'HEAL')).toHaveLength(1);
});

it.each([0, 40])('회수 전 다시 쓰러지면 새 미사용분 %i만 잔향으로 남는다', (amount) => {
  const { world, campaign, tap, fall } = start({ ...newJourney(2026), resonance: 250 });
  world.z = -4;
  world.fighter.gauge = 93;
  fall();
  expect(world.fighter.gauge).toBe(0);
  expect(campaign.snapshot()).toMatchObject({ echo: { amount: 250, z: -4 }, resonance: 0 });
  tap(control.restart);
  world.rewards.resonance = amount;
  world.z = -1;
  fall();
  expect(campaign.data.echo).toEqual(amount ? { amount, x: 0, z: -1 } : null);
});

it('복원한 잔향은 접근 시 한 번만 지급하고 다음 저장에서 제거한다', () => {
  const { world, campaign, tap, events } = start({
    ...newJourney(2026),
    echo: { x: 0, z: 4, amount: 356 },
    resonance: 40,
  });
  tap();
  tap();
  expect(events.filter((e) => e.type === 'ECHO_RECOVERED')).toHaveLength(1);
  expect(world.rewards.resonance).toBe(396);
  expect(campaign.snapshot().echo).toBeNull();
  expect(campaign.dirty).toBe(true);
});

it('해금된 중간 비석과 코어는 복귀·재접속 뒤에도 유지한다', () => {
  const saved = { ...newJourney(0), bosses: { monolith: true, eclipse: false } };
  const { world, campaign, tap, fall } = start(saved);
  const stone = world.field!.stones.find((s) => s.kind === 'midpoint')!;
  world.x = stone.x;
  world.z = stone.z;
  world.ground = world.field!.terrain.getTerrainHeight(stone.x, stone.z);
  tap(control.interact);
  tap(control.up);
  tap(control.up);
  tap(control.confirm);
  tap(control.close);
  fall();
  tap(control.restart);
  expect(campaign.snapshot()).toMatchObject({
    checkpoint: 'midpoint',
    activated: ['entrance', 'midpoint'],
    build: { cores: { black: 'guardian' } },
  });
  const restored = start(campaign.snapshot());
  expect(restored.world.field!.current.kind).toBe('midpoint');
  expect(restored.world.fighter.build.cores.black).toBe('guardian');
});
