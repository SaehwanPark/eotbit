import { Fighter } from '../../simulation/fighter';
import { initialBuild } from '../../domain/progression/growth';
import { room } from './room';
import { expect, it } from 'vitest';
import { sceneJourney, setupScene } from '../../app/playScenes';
import { intersectsCrack, sight } from '../../domain/world/gorge';
import { control, Controls } from '../../simulation/controls';
import { contactTicks } from '../../simulation/charge';
import { World } from '../../simulation/worldRuntime';
import { GameSave } from '../../shell/storage/gameSave';
import { ThreatCompass } from '../../shell/ui/threats';

function mine(name: string) {
  const w = new World(2026, () => {}, 'field', sceneJourney(name, 2026));
  setupScene(w, name);
  const input = new Controls();
  return {
    w,
    input,
    field: w.field!,
    until: (tick: number) => {
      while (w.tick < tick) w.advance(input);
    },
  };
}
it.each([10, 11])('쇠뿔의 화면 밖 예고가 접촉과 일치하며 막기 경과 %i틱을 구분한다', (age) => {
  const { w, field, until } = mine('horn');
  until(41);
  const compass = new ThreatCompass(),
    b = field.monolith;
  compass.update(w);
  expect(compass.signals).toContain('charge');
  const at = w.tick + contactTicks(w, b, b.angle, b.warningLength);
  expect(at).toBe(116);
  until(at - 11);
  compass.update(w);
  expect(compass.signals).toContain('charge');
  until(at - 10);
  compass.update(w);
  expect(compass.signals).toContain('parry');
  // 조작을 다시 시작해 예측한 접촉 틱 양쪽에서 막기를 누른다.
  const run = mine('horn');
  run.w.yaw = 0;
  run.until(at - age - 1);
  run.input.set(control.guard, true);
  run.until(at - 1);
  expect(run.w.fighter.lastDefense).toBeNull();
  run.until(at);
  expect(run.w.fighter.lastDefense).toBe(age === 10 ? 'ENEMY_PARRIED' : 'BLOCK');
  expect(run.field.monolith.groggyUntil > at).toBe(age === 10);
});
it('무자원 때의 기본 시야와 해방 120틱, 등불을 끈 다른 장과의 왕복', () => {
  const { w, field, input, until } = mine('mine');
  expect(sight('black', 1, -Infinity, -Infinity)).toBe(4);
  expect(sight('white', 1, -Infinity, -Infinity)).toBe(9);
  expect(sight('white', 31, 4, -Infinity)).toBe(12);
  input.set(control.melee, true);
  until(1);
  input.clear();
  until(120);
  expect(sight('white', 120, field.lastAbsorb, field.lastRelease)).toBe(52);
  until(121);
  expect(sight('white', 121, field.lastAbsorb, field.lastRelease)).toBe(9);
  w.z = -126;
  until(122);
  expect(w.campaign!.data.lamp).toBe(true);
  w.campaign!.update({ bosses: { monolith: true, eclipse: true }, ending: true });
  input.set(control.confirm, true);
  until(123);
  const saved = w.campaign!.snapshot();
  expect(saved.stageId).toBe(4);
  expect(saved.lamp).toBeUndefined();
  expect(saved.archive.find((v) => v.stageId === 3)?.lamp).toBe(true);
  let raw: string | null = null;
  const storage = () => ({
    getItem: () => raw,
    setItem: (_: string, s: string) => {
      raw = s;
    },
  });
  expect(new GameSave(storage).write(saved)).toBe(true);
  expect(new GameSave(storage).read()).toEqual(saved);
});
it.each(['black', 'white'] as const)(
  '불돌의 균열은 %s 검에도 너비 1.72m 안에서 한 번 맞는다',
  (color) => {
    const { w, field, until } = mine('furnace');
    w.fighter.polarity = color;
    until(656);
    const c = field.eclipse.fissures[0]!;
    expect(c.at).toBe(731);
    expect(intersectsCrack(c, c)).toBe(true);
    const point = (d: number) => ({
      x: c.x + Math.cos(c.angle) * d,
      z: c.z + Math.sin(c.angle) * d,
    });
    expect(intersectsCrack(c, point(0.859))).toBe(true);
    expect(intersectsCrack(c, point(0.861))).toBe(false);
    until(730);
    Object.assign(w, point(0.85));
    const hp = w.fighter.hp;
    until(731);
    expect(w.fighter.hp).toBe(hp - 26);
    until(735);
    expect(w.fighter.hp).toBe(hp - 26);
  },
);

it('불돌빛씨는 여러 적을 같이 내려쳐도 한 번만 기력을 준다', () => {
  function plunge(equipped: boolean) {
    const { tap, world, events, run } = room(0);
    world.fighter = new Fighter(world.emit, {
      ...initialBuild,
      cores: { white: equipped ? 'ember' : null, black: null },
    });
    for (const [i, e] of world.enemies.slice(0, 2).entries())
      Object.assign(e, { x: i - 0.5, z: -2 });
    tap(control.jump);
    run(2);
    tap(control.attack);
    run(12);
    expect(events.filter((e) => e.type === 'MELEE_HIT').length).toBeGreaterThanOrEqual(2);
    return world.fighter.stamina;
  }
  expect(plunge(true) - plunge(false)).toBeCloseTo(5);
});
