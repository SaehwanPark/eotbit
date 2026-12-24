import { expect, it } from 'vitest';
import { highlandJourney, unlocked } from '../../domain/progression/journey';
import { control, Controls } from '../../simulation/controls';
import { World, type GameEvent } from '../../simulation/worldRuntime';

function enter() {
  const events: GameEvent[] = [];
  const world = new World(2026, (e) => events.push(e), 'field', {
    ...highlandJourney(2026),
    bosses: { monolith: true, eclipse: false },
  });
  const boss = world.field!.eclipse,
    input = new Controls();
  world.x = boss.x;
  world.z = boss.z + 12;
  world.ground = boss.ground;
  world.fighter.hp = 10000;
  world.advance(input);
  function until(tick: number) {
    while (world.tick < tick) world.advance(input);
  }
  return { world, boss, input, events, until };
}

function secondPhase() {
  const fight = enter();
  fight.boss.hurt(1200, fight.world.tick);
  fight.until(2);
  expect(fight.boss.phase).toBe(2);
  return fight;
}

it('기사에서 옆 드론으로 표적을 옮겨도 세 드론의 날개 위까지 화면에 들어온다', () => {
  const { world, boss, input, until } = enter();
  until(600);
  world.locked = boss;
  until(624);
  input.set(control.cycle, true);
  until(654);
  expect(world.locked).toBe(boss.drones[0]);
  for (const drone of boss.drones)
    expect(world.view.contains(drone.x, drone.heightAt() + 0.8, drone.z)).toBe(true);
});

it('십자 빔과 반대 색 유도탄 두 발이 겹치고 접근한 뒤에는 추적을 멈춘다', () => {
  const { world, until } = secondPhase();
  until(435);
  const { shots, beams } = world.barrage;
  expect(beams.filter((b) => b.active && b.color === 'black')).toHaveLength(4);
  const tracking = () => Array.from(shots.steering.subarray(0, shots.count)).filter((t) => t > 0);
  expect(tracking()).toHaveLength(2);
  for (let i = 0; i < shots.count; i++) if (shots.steering[i]) expect(shots.black[i]).toBe(0);
  until(502);
  expect(tracking()).toHaveLength(0);
});

it('도약 중 록온 카메라는 검사와 기사를 함께 담고 착지 피해는 가드를 관통한다', () => {
  const { world, boss, input, events, until } = secondPhase();
  until(516);
  input.set(control.lock, true);
  until(547);
  expect(boss.lift).toBeCloseTo(4.3);
  expect(world.view.contains(boss.x, boss.heightAt(world.tick) + 1, boss.z)).toBe(true);
  expect(world.view.contains(world.x, world.ground, world.z)).toBe(true);
  input.set(control.guard, true);
  until(577);
  expect(boss.lift).toBe(0);
  expect(events).toContainEqual(
    expect.objectContaining({ type: 'HIT', source: 'slam', damage: 32 }),
  );
  until(592);
  expect(boss.polarity).toBe('white');
  until(902);
  expect(boss.polarity).toBe('black');
});

it('첫 돌격을 맞으면 두 번째 돌격 전에 28틱의 독립된 전조가 있다', () => {
  const { events, until } = secondPhase();
  until(820);
  expect(events.filter((e) => e.type === 'CHARGE_WARNING').map((e) => e.tick)).toEqual([626, 727]);
  expect(events.filter((e) => e.type === 'CHARGE_START').map((e) => e.tick)).toEqual([668, 755]);
  expect(events).toContainEqual({ tick: 755, type: 'FOLLOWUP_DASH' });
  expect(events.filter((e) => e.type === 'HIT' && e.source === 'charge')).toHaveLength(2);
});

it('멀리 떨어져 2타 전조 시점에도 1타가 이동 중이면 충돌까지 패링 기회가 남는다', () => {
  const { world, boss, input, events, until } = secondPhase();
  until(625);
  boss.z = boss.arena.z - 16;
  world.z = boss.arena.z + 18;
  until(727);
  expect(boss.charge).toBe('rush');
  until(744);
  input.set(control.guard, true);
  until(820);
  expect(events).toContainEqual(expect.objectContaining({ type: 'FOLLOWUP_CANCELLED' }));
  expect(events.filter((e) => e.type === 'CHARGE_START')).toHaveLength(1);
});

it('소환 중 보스를 처치해도 드론이 사라지며 장 종료와 다음 입구에 보상이 한 번만 지급된다', () => {
  const { world, boss, events, input, until } = enter();
  world.campaign!.update({ shortcutOpen: true });
  until(600);
  expect(boss.drones.map((d) => d.hp)).toEqual([40, 40, 40]);
  world.z = boss.arena.z + 2;
  boss.z = boss.arena.z;
  boss.x = world.x;
  boss.hp = 1;
  input.set(control.attack, true);
  until(630);
  expect(boss.drones.every((d) => !d.hp)).toBe(true);
  expect(world.barrage.shots.count).toBe(0);
  expect(world.campaign!.data).toMatchObject({ clears: 1, ending: true });
  input.set(control.restart, true);
  until(631);
  expect(world.campaign!.data.ending).toBe(true);
  until(670);
  input.set(control.confirm, true);
  until(671);
  const next = world.campaign!.data;
  expect(next).toMatchObject({
    stageId: 2,
    completions: 0,
    archive: [{ stageId: 1, shortcutOpen: true }],
    bosses: { monolith: false, eclipse: false },
    clears: 1,
    ending: false,
    shortcutOpen: false,
  });
  expect(unlocked(next)).toEqual({ monolith: true, eclipse: true });
  expect(world.rewards.resonance).toBe(1500);
  expect(events.filter((e) => e.type === 'HIGHLAND_CLEARED')).toHaveLength(1);
});
