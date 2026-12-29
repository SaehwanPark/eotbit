import { expect, it } from 'vitest';
import { sceneJourney, setupScene } from '../../app/playScenes';
import { control, Controls } from '../../simulation/controls';
import { World, type GameEvent } from '../../simulation/worldRuntime';
import { stoneAt } from '../../domain/world/crossings';
import { gust, ruin } from '../../domain/world/sky';
import { initialBuild } from '../../domain/progression/growth';
import { Fighter } from '../../simulation/fighter';
import { room } from './room';

function sky(name = 'sky') {
  const events: GameEvent[] = [];
  const w = new World(2026, (e) => events.push(e), 'field', sceneJourney(name, 2026));
  setupScene(w, name);
  const field = w.field!,
    input = new Controls();
  function run(n = 1) {
    for (let i = 0; i < n; i++) w.advance(input);
  }
  return { events, w, field, input, run };
}

it('대시 6틱에 수평 3m를 이동한다. 연타, 공중 막기와 점프는 착지 전까지 무효다', () => {
  const { w, input, run, events } = sky();
  input.pressed = control.jump;
  run(3);
  input.held = control.forward;
  input.pressed = control.dodge;
  run(6);
  expect(w.z).toBeCloseTo(2);
  expect(w.fighter.stamina).toBe(w.fighter.maxStamina);
  expect(w.fighter.action.kind).toBe('LOCOMOTION');
  input.pressed = control.dodge | control.guard | control.jump;
  run(6);
  expect(w.z).toBeCloseTo(2 - 0.65 * 0.5);
  expect(w.flight.canDash(w)).toBe(false);
  expect(w.fighter.action.kind).toBe('LOCOMOTION');
  expect(events.filter((e) => e.type === 'JUMP')).toHaveLength(1);
  run(27);
  expect(w.fighter.airborne).toBe(false);
  expect(w.flight.canDash(w)).toBe(true);
});

it('공중에서도 횡이동과 대시는 정면을 바꾸지 않고 대시 궤적은 발동할 때 정한다', () => {
  const { w, input, run } = sky();
  input.held = control.right;
  input.pressed = control.jump;
  run(3);
  expect(w.facing).toBe(0);
  const { x, z } = w;
  input.pressed = control.dodge;
  run();
  input.lookX = -100;
  run(5);
  expect(w.x - x).toBeCloseTo(3);
  expect(w.z).toBeCloseTo(z);
  expect(w.facing).toBeCloseTo(-0.4);
  input.pressed = control.attack;
  run();
  input.lookX = 100;
  run();
  expect(w.fighter.action.kind).toBe('ATTACK');
  expect(w.facing).toBeCloseTo(-0.4);
});

it('입구 비석에 닿아 멈춰도 대시를 충전하거나 반대편으로 관통하지 않는다', () => {
  const { w, field, input, run } = sky();
  const stone = field.stones[0]!;
  w.z = stone.z;
  input.pressed = control.jump;
  run(4);
  input.held = control.left;
  input.pressed = control.dodge;
  run(6);
  const blocked = w.x;
  expect(blocked).toBeLessThan(0);
  expect(blocked - stone.x).toBeGreaterThan(1.16);
  input.held = control.right;
  input.pressed = control.dodge;
  run(6);
  expect(w.x - blocked).toBeLessThan(0.4);
  expect(w.flight.canDash(w)).toBe(false);
});

it('왕도에서도 훈련장과 같이 체공 대시가 없다', () => {
  const { w, input, run } = sky('capital');
  input.pressed = control.jump;
  run();
  input.held = control.forward;
  input.pressed = control.dodge;
  run(6);
  expect(w.z).toBeCloseTo(5 - 0.325);
  expect(w.flight.canDash(w)).toBe(false);
});

it('이동석은 매 틱 발을 옮기며 이탈 뒤 벽에 닿아도 끌어올리지 않는다', () => {
  const { w, field, run } = sky();
  const c = field.traversal.sections[0]!,
    s = c.stones[1]!;
  Object.assign(w, { x: s.x, z: s.z, ground: s.y });
  run();
  const offset = w.x - stoneAt(c, s, 1).x;
  for (let tick = 2; tick <= 480; tick++) {
    run();
    expect(w.x).toBeCloseTo(stoneAt(c, s, tick).x + offset);
    expect(field.traversal.standing?.stone).toBe(s);
  }
  w.z = s.z - 1.7;
  run(60);
  expect(w.ground).toBeCloseTo(ruin(c).y);
  expect(field.traversal.standing).toBeNull();
});

it('돌풍 예고와 밀침의 경계에서 고정석은 쉼터다', () => {
  const { w, run } = sky('stair');
  const x = w.x;
  run(265);
  expect(gust(227).warning).toBe(true);
  expect(gust(228).gusting).toBe(true);
  expect(gust(264).gusting).toBe(false);
  expect(w.x).toBe(x);
});

it('저녁별 이동 중에는 피해와 탄이 없고 높은 섬의 사망 메아리는 아래 문에 남는다', () => {
  const { w, field, run, input } = sky('summit');
  const b = field.eclipse;
  run(1000);
  const hp = b.hp;
  b.hurt(100, w.tick);
  expect(b.hp).toBe(hp);
  expect(w.barrage.shots.count).toBe(0);
  expect(b.crossing).toBe(true);
  Object.assign(w, b.vent);
  input.held = control.forward;
  input.pressed = control.jump;
  run(76);
  expect(b.elevated).toBe(true);
  expect(w.ground).toBe(b.summit.elevation);
  w.rewards.resonance = 333;
  w.campaign!.fall(w);
  expect(w.campaign!.localEcho!.z).toBeCloseTo(b.initialArena.z + b.initialArena.flatRadius + 2.5);
  w.respawn();
  expect(b.arena).toBe(b.initialArena);
  expect(b.ground).toBe(b.initialArena.elevation);
});

it('별빛씨를 꽂은 검으로 공중 전환한 첫 내려치기에만 피해 15%를 더한다', () => {
  function hit(star: boolean, change: boolean) {
    const { world, tap, run } = room(0);
    const enemy = world.pattern.enemy;
    world.fighter = new Fighter(() => {}, {
      ...initialBuild,
      cores: { white: star && !change ? 'star' : null, black: star && change ? 'star' : null },
    });
    tap(control.jump);
    run(2);
    if (change) tap(control.switch);
    run(2);
    tap(control.attack);
    run(41);
    expect(world.fighter.switchedInAir).toBe(false);
    const damage = enemy.maxHp - enemy.hp;
    expect(damage).toBeGreaterThan(0);
    return damage;
  }
  expect(hit(true, true)).toBeCloseTo(hit(false, true) * 1.15);
  expect(hit(true, false)).toBeCloseTo(hit(false, false));
});
