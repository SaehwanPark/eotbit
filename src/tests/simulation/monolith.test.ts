import { expect, it } from 'vitest';
import { type Polarity } from '../../domain/combat/polarity';
import { initialBuild } from '../../domain/progression/growth';
import { highlandJourney, newJourney } from '../../domain/progression/journey';
import { VERTICAL_FOV } from '../../simulation/cameraFrame';
import { control, Controls } from '../../simulation/controls';
import { Fighter } from '../../simulation/fighter';
import { FIXED_DT } from '../../simulation/fixedLoop';
import { type GameEvent, World } from '../../simulation/worldRuntime';

function guardian(slot: Polarity) {
  const fighter = new Fighter(() => {}, {
    ...initialBuild,
    cores: { ...initialBuild.cores, [slot]: 'guardian' },
  });
  const input = new Controls();
  input.set(control.guard, true);
  const guard = (tick: number) => {
    fighter.update(tick, input, false, 0, false);
    input.endTick();
  };
  const beam = () =>
    fighter.defend(
      {
        kind: 'beam',
        damagePerSecond: 42,
        dt: FIXED_DT,
        polarity: 'white',
        contact: { kind: 'entry' },
      },
      true,
    );
  return { fighter, guard, beam };
}

it('수호 코어는 장착 색의 빔 소모와 퍼펙트 진입에만 적용된다', () => {
  for (const color of ['white', 'black'] as const) {
    const { guard, fighter, beam } = guardian(color);
    guard(1);
    beam();
    expect(fighter.gauge).toBeCloseTo((color === 'white' ? 38.4 : 32) + 0.8);
    guard(30);
    fighter.stamina = 80;
    beam();
    expect(fighter.stamina).toBeCloseTo(80 + (8 - (color === 'white' ? 22.4 : 28)) / 60);
    expect(fighter.gauge).toBeCloseTo((color === 'white' ? 38.4 : 32) + 1.6);
  }
});
it('동색 탄 퍼펙트 흡수 보너스가 20% 오르고 오라 추가 탄은 기본 흡수량을 유지한다', () => {
  const { guard, fighter } = guardian('white');
  guard(1);
  const shot = { kind: 'projectile', damage: 15, polarity: 'white' } as const;
  fighter.defend(shot, true);
  expect(fighter.gauge).toBeCloseTo(38.4);
  fighter.defend(shot, false);
  expect(fighter.gauge).toBeCloseTo(54.4);
});

function fight(saved = highlandJourney(2026)) {
  const input = new Controls();
  const events: GameEvent[] = [];
  const world = new World(saved.seed, (e) => events.push(e), 'field', saved);
  const boss = world.field!.monolith;
  world.x = boss.arena.x;
  world.z = boss.arena.z + 10;
  world.ground = boss.ground;
  world.advance(input);
  return { world, boss, input, events };
}

it('문을 지나면 방 안에서만 이동하며 격파 후 보스와 보상을 다시 생성하지 않는다', () => {
  const { world, boss, input, events } = fight();
  input.set(control.back, true);
  for (let i = 0; i < 190; i++) world.advance(input);
  expect(Math.hypot(world.x - boss.x, world.z - boss.z)).toBeLessThan(boss.arena.flatRadius);
  expect(world.barrage.beams[0]!.active).toBe(true);
  input.clear();
  boss.z = world.z - 2;
  boss.hp = 1;
  input.set(control.attack, true);
  for (let i = 0; i < 10; i++) world.advance(input);
  expect(boss.active).toBe(false);
  expect(world.barrage.beams[0]!.active).toBe(false);
  expect(world.rewards.resonance).toBe(720);
  expect(events.filter((e) => e.type === 'BOSS_DEFEATED')).toHaveLength(1);
  const again = fight(world.campaign!.snapshot());
  expect(again.boss.hp).toBe(0);
  expect(again.boss.active).toBe(false);
  expect(again.world.rewards.resonance).toBe(720);
  expect(again.events.some((e) => e.type === 'BOSS_START')).toBe(false);
});

it('교차 탄막과 돌격 중에도 2페이즈 교대 시각은 밀리지 않는다', () => {
  const { world, boss, input } = fight();
  boss.hurt(900, world.tick);
  world.advance(input);
  expect(boss.phase).toBe(2);
  expect(boss.polarity).toBe('black');
  world.fighter.hp = 10000;
  for (let i = 0; i < 1079; i++) world.advance(input);
  expect(boss.polarity).toBe('black');
  world.advance(input);
  expect(boss.polarity).toBe('white');
});

it('절벽 쪽 가장자리로 보스전을 건너뛰거나 문 앞에서 미리 록온할 수 없다', () => {
  const world = new World(2026, () => {}, 'field');
  const input = new Controls();
  const { arena } = world.field!.monolith;
  world.x = arena.x;
  world.z = arena.z + arena.flatRadius + 1;
  input.set(control.lock, true);
  world.advance(input);
  expect(world.locked).toBeNull();
  const { ux, uz, yaw } = world.field!.exit;
  const d = arena.flatRadius - 1.01;
  const x = arena.x + ux * d - uz * 8,
    z = arena.z + uz * d + ux * 8;
  Object.assign(world, { x, z, yaw, ground: arena.elevation });
  input.set(control.forward, true);
  world.advance(input);
  expect([world.x, world.z]).toEqual([x, z]);
  expect(world.campaign!.data.bosses.monolith).toBe(false);
});

it('첫 장 선돌지기 잠금에서 검사와 핵을 담고 첫 탄이 나오기 전 시야를 돌려준다', () => {
  const input = new Controls();
  const world = new World(2026, () => {}, 'field', { ...newJourney(2026), introSeen: true });
  const boss = world.field!.monolith;
  world.x = boss.x;
  world.z = boss.z + 20;
  world.ground = boss.ground;
  world.advance(input);
  expect(boss.active).toBe(true);
  expect(world.view.fov).toBe(VERTICAL_FOV);
  world.locked = boss;
  let narrowest = VERTICAL_FOV;
  for (let age = 1; age <= 45; age++) {
    const prior = world.view.fov;
    world.advance(input);
    const view = world.view;
    expect(Math.abs(view.fov - prior)).toBeLessThan(1);
    expect(view.contains(world.x, world.ground, world.z)).toBe(true);
    expect(view.contains(boss.x, boss.heightAt(world.tick), boss.z)).toBe(true);
    narrowest = Math.min(narrowest, view.fov);
    if (age >= 44) expect(view.fov).toBe(VERTICAL_FOV);
  }
  expect(narrowest).toBeLessThan(VERTICAL_FOV);
  expect(world.barrage.shots.count).toBeGreaterThan(0);
});
