import { cliffScene } from '../../app/playScenes';
import { expect, it } from 'vitest';
import { World, type GameEvent } from '../../simulation/worldRuntime';
import { Controls, control } from '../../simulation/controls';

function charge(side = 0) {
  const events: GameEvent[] = [];
  const w = new World(2026, (e) => events.push(e), 'field');
  const { foe, start } = cliffScene(w, side);
  const input = new Controls();
  const run = (ticks: number) => {
    for (let i = 0; i < ticks; i++) w.advance(input);
  };
  return { w, events, foe, input, run, start };
}

it.each(['hit', 'guard', 'parry', 'step'])('같은 벼랑에서 돌진에 %s 대응', (response) => {
  const { w, events, input, run, start, foe } = charge(-4);

  if (response === 'guard') input.set(control.guard, true);
  run(40);
  if (response === 'parry') input.set(control.guard, true);
  if (response === 'step') {
    input.set(control.right, true);
    input.set(control.dodge, true);
  }
  run(7);
  input.set(control.right, false);
  run(82);
  if (response === 'step') {
    expect(foe.hp).toBe(0);
    expect(events.filter((e) => e.type === 'DEFEATED')).toHaveLength(1);
    expect(w.campaign!.data.kills).toBe(1);
    expect(w.fighter.hp).toBe(100);
  } else if (response === 'hit') {
    expect(start - w.x).toBeCloseTo(2.5);
    expect(w.fighter.hp).toBe(0);
    expect(w.campaign!.data.echo?.amount).toBe(255);
  } else {
    expect(start - w.x).toBeCloseTo(response === 'guard' ? 0.7 : 0);
    expect(w.fighter.hp).toBeGreaterThan(0);
    if (response === 'parry') expect(foe.groggyUntil).toBeGreaterThan(w.tick);
  }
});

it('같은 충격으로 하층에 착지한 뒤 기류로 돌아온다', () => {
  const { w, run, input, events } = charge(4);
  run(104);
  expect(w.ground).toBeCloseTo(60.85);
  expect(w.fighter.hp).toBe(82);
  expect(events.filter((e) => e.type === 'LOWER_LANDING')).toHaveLength(1);
  input.set(control.jump, true);
  input.set(control.forward, true);
  input.set(control.left, true);
  run(66);
  expect(w.ground).toBeCloseTo(64, 1);
  expect(w.fighter.airborne).toBe(false);
});

it('전조가 보이지 않은 돌진은 피해만 주고 연속 충격은 한 번만 민다', () => {
  const { w, run, events, start } = charge(-4);
  w.yaw = -Math.PI / 2;
  w.view.update(w, true);
  run(65);
  expect(w.x).toBe(start);
  expect(w.fighter.hp).toBe(82);
  w.field!.knockback(w, Math.PI / 2, 0.7);
  run(6);
  w.field!.knockback(w, Math.PI / 2, 2.5);
  run(18);
  expect(events.filter((e) => e.type === 'KNOCKBACK')).toHaveLength(1);
  expect(w.x - start).toBeCloseTo(0.7);
});

it('보통 탄은 절벽에서 위치를 바꾸지 않는다', () => {
  const { w, run, start } = charge(-4);
  w.barrage.shots.spawn('black', w.x, w.ground + 1.1, w.z, 0, 0, 0);
  run(4);
  expect(w.fighter.hp).toBe(80);
  expect(w.x).toBe(start);
});
