import { it, expect } from 'vitest';
import { sceneJourney, setupScene } from '../../app/playScenes';
import { newJourney, type Journey } from '../../domain/progression/journey';
import { travelTo } from '../../domain/progression/travel';
import { initialBuild } from '../../domain/progression/growth';
import { handle, mirrors, receiver, seals, shrine } from '../../domain/world/snow';
import { GameSave } from '../../shell/storage/gameSave';
import { Controls, control } from '../../simulation/controls';
import { Fighter } from '../../simulation/fighter';
import { World, type GameEvent } from '../../simulation/worldRuntime';
import { room } from './room';

function save(data: Journey) {
  let raw: string | null = null;
  const store = () => ({
    getItem: () => raw,
    setItem: (_: string, s: string) => {
      raw = s;
    },
  });
  if (!new GameSave(store).write(data)) return null;
  return new GameSave(store).read();
}
function snow(data = sceneJourney('snow', 2026)!) {
  const events: GameEvent[] = [];
  const w = new World(2026, (e) => events.push(e), 'field', data);
  const input = new Controls();
  function run(ticks = 1) {
    for (let i = 0; i < ticks; i++) w.advance(input);
  }
  const press = (key: number) => {
    input.set(key, true);
    input.set(key, false);
    run();
  };
  return { w, input, events, c: w.campaign!, snow: w.field!.snow!, field: w.field!, run, press };
}

it('반사 거울을 현장에서 되돌리고 봉인 후 재접속과 왕복에서도 표식을 남긴다', () => {
  const { w, c, snow: ice, press } = snow();
  const use = (p: typeof handle | (typeof mirrors)[number]) => {
    Object.assign(w, p);
    press(control.interact);
  };
  use(mirrors[1]);
  use(handle);
  expect(ice.turns).toEqual([0, 0]);
  use(mirrors[1]);
  use(mirrors[0]);
  expect(ice.beam.at(-1)).toBe(receiver);
  use(handle);
  const back = save(c.snapshot())!;
  expect(back.seals).toEqual(['reflection']);
  const shore = travelTo(back, 2, 'entrance')!;
  expect(shore.seals).toBeUndefined();
  expect(save(travelTo(shore, 4, 'entrance')!)?.seals).toEqual(back.seals);
});
it('공명 오답은 해제한 다른 봉인과 게이지를 건드리지 않는다', () => {
  const { w, c, press, snow: ice } = snow();
  c.update({ seals: ['reflection'] });
  Object.assign(w, shrine);
  press(control.interact);
  press(control.interact);
  expect(ice.note).toBe(0);
  expect(c.data.seals).toEqual(['reflection']);
  for (const color of ['white', 'black', 'white'] as const) {
    w.fighter.polarity = color;
    press(control.interact);
  }
  expect(c.data.seals).toEqual(['reflection', 'chime']);
  expect(w.fighter.gauge).toBe(0);
});
it.each([40, 60, 80])(
  '발밑이 꺼지면 직전 고정석 %i로 돌아가며 체력 1과 다른 진행을 보존한다',
  (x) => {
    const { w, c, run, events } = snow();
    c.update({ seals: ['chime'], echo: { x: 10, z: 5, stageId: 3, amount: 30 } });
    w.fighter.hp = 5;
    Object.assign(w, { x, z: -54 });
    run();
    w.x = x === 40 ? 50 : 70;
    w.fighter.polarity = x === 40 ? 'black' : 'white';
    run(60);
    expect(w.x).toBe(x);
    expect(w.fighter.hp).toBe(1);
    expect(events.filter((e) => e.type === 'RETRY')).toHaveLength(1);
    expect(c.data.seals).toEqual(['chime']);
    expect(c.data.echo?.amount).toBe(30);
  },
);
it('서리종은 두 봉인에서 한 번만 나타나며 신전은 세 봉인과 격파가 모두 있어야 열린다', () => {
  const { w, c, run, field, events } = snow();
  Object.assign(w, { x: 0, z: -54 });
  run();
  expect(field.boss).toBeNull();
  c.update({ seals: ['reflection', 'switch'] });
  run();
  expect(field.boss).toBe(field.monolith);
  field.monolith.hurt(9999, w.tick + 1);
  run();
  expect(c.data.activated).toContain('midpoint');
  run(60);
  expect(events.filter((e) => e.type === 'BOSS_DEFEATED')).toHaveLength(1);
  const restored = snow(save(c.snapshot())!);
  Object.assign(restored.w, { x: 0, z: -54 });
  restored.run();
  expect(restored.field.boss).toBeNull();
  const gate = () => {
    w.z = -118.1;
    field.move(w, 0, -117.97);
    return w.z;
  };
  expect(gate()).toBe(-117.97);
  c.update({ seals });
  expect(gate()).toBe(-118.1);
  c.update({ bosses: { monolith: false, eclipse: false } });
  expect(gate()).toBe(-117.97);
});
it('다른 장에 봉인을 붙이거나 중복 봉인과 두 봉인으로 신전 방문을 위조할 수 없다', () => {
  const state = sceneJourney('retry-4', 4)!;
  expect(save(state)).not.toBeNull();
  expect(save({ ...newJourney(4), seals })).toBeNull();
  expect(save({ ...state, seals: ['switch', 'switch', 'chime'] })).toBeNull();
  expect(save({ ...state, seals: ['switch', 'chime'] })).toBeNull();
});
it('분신은 처치 보상 없이 흩어지고 다음 거울에 두 명이 다시 나타난다', () => {
  const { w, c, field, run } = snow(sceneJourney('ice', 2026)!);
  setupScene(w, 'ice');
  run(61);
  const b = field.eclipse;
  const alive = () => b.drones.filter((d) => d.hp > 0);
  expect(alive()).toHaveLength(2);
  alive()[0]!.hurt(1000, 62);
  run();
  expect(alive()).toHaveLength(0);
  expect(c.data.kills).toBe(0);
  expect(w.rewards.resonance).toBe(0);
  run(449);
  expect(alive()).toHaveLength(2);
});
it('서리빛씨는 쳐낸 검의 첫 약공격에만 강인도 피해 30%를 더한다', () => {
  const { world, tap, run } = room();
  const f = new Fighter(world.emit, { ...initialBuild, cores: { white: 'frost', black: null } });
  world.fighter = f;
  f.parriedAt = 0;
  const foe = world.enemies[0]!;
  tap(control.attack);
  run(36);
  expect(foe.poise).toBe(87);
  tap(control.attack);
  run(12);
  expect(foe.poise).toBe(77);
});
