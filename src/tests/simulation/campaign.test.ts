import { expect, it } from 'vitest';
import { rideTicks } from '../../simulation/field/shortcut';
import { highlandJourney, shrineHeals, type Journey } from '../../domain/progression/journey';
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
    const autoHeal = input.autoHeal;
    input.autoHeal = false;
    world.fighter.hp = 10;
    world.barrage.shots.spawn('white', world.x, world.ground + 1.1, world.z, 0, 0, 0);
    tap();
    input.autoHeal = autoHeal;
    expect(world.fighter.hp).toBe(0);
  }
  return { world, campaign: world.campaign!, input, tap, events, fall };
}

it('레벨 비용을 한 번만 쓰며 비석에서 나온 뒤 최대 체력과 회복량을 적용한다', () => {
  const { world, campaign, tap, events } = start({
    ...highlandJourney(0),
    resonance: 200,
    heals: 1,
  });
  tap(control.interact);
  tap(control.confirm);
  tap(control.confirm);
  expect(campaign.message).toBe('울림이 부족합니다');
  expect(campaign.snapshot()).toMatchObject({ resonance: 0, build: { stats: { vit: 11 } } });
  tap(control.close);
  expect(world.fighter.hp).toBe(110);
  tap(control.heal);
  expect(world.rewards.heals).toBe(shrineHeals);
  world.fighter.hp = 50;
  tap(control.heal);
  expect(world.fighter.hp).toBe(96);
  expect(world.rewards.heals).toBe(shrineHeals - 1);
  tap(control.heal);
  expect(world.fighter.hp).toBe(110);
  expect(world.rewards.heals).toBe(shrineHeals - 2);
  tap(control.heal);
  expect(world.rewards.heals).toBe(shrineHeals - 2);
  expect(events.filter((e) => e.type === 'HEAL')).toHaveLength(2);
});

it('비석 휴식과 이동은 회복 충전을 최소 기준치까지 채우고 초과분은 유지한다', () => {
  const empty = start({ ...highlandJourney(0), heals: 0 });
  empty.tap(control.interact);
  expect(empty.world.rewards.heals).toBe(shrineHeals);
  expect(empty.campaign.snapshot().heals).toBe(shrineHeals);

  const extra = start({ ...highlandJourney(0), heals: shrineHeals + 2 });
  extra.tap(control.interact);
  expect(extra.world.rewards.heals).toBe(shrineHeals + 2);
  extra.tap(control.lock);
  extra.tap(control.confirm);
  expect(extra.world.rewards.heals).toBe(shrineHeals + 2);

  const travelEmpty = start({
    ...highlandJourney(0),
    heals: 0,
    bosses: { monolith: true, eclipse: false },
    activated: ['entrance', 'midpoint'],
    checkpoint: 'midpoint',
  });
  const stone = travelEmpty.world.field!.stones.find((s) => s.kind === 'midpoint')!;
  Object.assign(travelEmpty.world, {
    x: stone.x,
    z: stone.z,
    ground: travelEmpty.world.field!.terrain.getTerrainHeight(stone.x, stone.z),
  });
  travelEmpty.tap(control.interact);
  travelEmpty.world.rewards.heals = 0;
  travelEmpty.tap(control.lock);
  travelEmpty.tap(control.confirm);
  expect(travelEmpty.world.rewards.heals).toBe(shrineHeals);
});

it('자동 회복은 기본 켜짐이며 회복량 손실이 없을 때만 틱당 하나씩 소비한다', () => {
  const { world, campaign, input, tap, events } = start({
    ...highlandJourney(0),
    heals: 2,
  });
  expect(input.autoHeal).toBe(true);
  const { maxHp, heal } = world.fighter.stats;
  world.fighter.hp = maxHp - heal + 1;
  tap();
  expect(world.rewards.heals).toBe(2);
  expect(world.fighter.hp).toBe(maxHp - heal + 1);
  expect(events.filter((e) => e.type === 'HEAL')).toHaveLength(0);

  world.fighter.hp = maxHp - heal;
  tap();
  expect(world.rewards.heals).toBe(1);
  expect(world.fighter.hp).toBe(maxHp);
  expect(campaign.lastHeal).toBe(world.tick);
  expect(campaign.dirty).toBe(true);
  expect(events.filter((e) => e.type === 'HEAL')).toEqual([
    { type: 'HEAL', tick: world.tick, amount: heal },
  ]);

  world.rewards.heals = 2;
  world.fighter.hp = maxHp - heal * 2;
  tap();
  expect(world.rewards.heals).toBe(1);
  expect(world.fighter.hp).toBe(maxHp - heal);
  tap();
  expect(world.rewards.heals).toBe(0);
  expect(world.fighter.hp).toBe(maxHp);

  world.rewards.heals = 1;
  world.fighter.hp = 0;
  tap();
  expect(world.rewards.heals).toBe(1);
});

it('자동 회복을 끄면 손실이 없어도 수동 입력 전에는 소비하지 않는다', () => {
  const { world, input, tap, events } = start({
    ...highlandJourney(0),
    heals: 1,
  });
  input.autoHeal = false;
  world.fighter.hp = world.fighter.stats.maxHp - world.fighter.stats.heal;
  tap();
  expect(world.rewards.heals).toBe(1);
  expect(events.filter((e) => e.type === 'HEAL')).toHaveLength(0);
  tap(control.heal);
  expect(world.rewards.heals).toBe(0);
  expect(world.fighter.hp).toBe(world.fighter.stats.maxHp);
  expect(events.filter((e) => e.type === 'HEAL')).toHaveLength(1);
});

it.each([0, 40])('회수 전 다시 쓰러지면 새 미사용분 %i만 잔향으로 남는다', (amount) => {
  const { world, campaign, tap, fall } = start({ ...highlandJourney(2026), resonance: 250 });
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
    ...highlandJourney(2026),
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
  const saved = { ...highlandJourney(0), bosses: { monolith: true, eclipse: false } };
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

it('선돌지기 처치 전에는 바람샘 양쪽에서 Q를 눌러도 진행하지 않는다', () => {
  const { world, campaign, tap } = start(highlandJourney(2026));
  const spring = world.field!.shortcut;
  for (const p of [spring.upper, spring.lower]) {
    Object.assign(world, { x: p.x, z: p.z, ground: p.y });
    tap(control.interact);
    expect(spring.riding || campaign.data.shortcutOpen || campaign.menu).toBe(false);
  }
});

it('상층에서 연 바람샘은 사망 뒤 재사용하고 도착해도 비석과 메아리는 그대로다', () => {
  const { world, campaign, tap, fall, events } = start({
    ...highlandJourney(2026),
    checkpoint: 'midpoint',
    activated: ['entrance', 'midpoint'],
    bosses: { monolith: true, eclipse: false },
    resonance: 500,
  });
  const spring = world.field!.shortcut;
  const stand = (p: typeof spring.lower) => Object.assign(world, { x: p.x, z: p.z, ground: p.y });
  stand(spring.lower);
  tap(control.interact);
  expect(spring.riding).toBe(false);
  stand(spring.upper);
  tap(control.interact);
  tap(control.interact);
  expect(events.filter((e) => e.type === 'SHORTCUT_OPEN')).toHaveLength(1);
  world.x += 3;
  fall();
  tap(control.restart);
  expect(campaign.data.shortcutOpen).toBe(true);
  const restored = campaign.snapshot();
  expect(restored.echo?.amount).toBe(500);
  stand(spring.lower);
  tap(control.interact);
  for (let i = 1; i < rideTicks; i++) {
    tap(i % 2 ? control.jump : control.interact);
    expect(spring.riding && world.fighter.airborne).toBe(true);
  }
  tap();
  expect(world.field!.current).toBe(spring.upper.site);
  expect(world.ground).toBe(spring.upper.y);
  expect(world.fighter.airborne || campaign.menu).toBe(false);
  expect(campaign.snapshot()).toEqual(restored);
  expect(world.field!.traversal.safe.y).toBe(spring.upper.y);
});
