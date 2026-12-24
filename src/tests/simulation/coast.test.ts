import { it, expect } from 'vitest';
import { newJourney } from '../../domain/progression/journey';
import { travelTo } from '../../domain/progression/travel';
import { World, type GameEvent } from '../../simulation/worldRuntime';
import { ProjectilePool } from '../../simulation/projectilePool';
import { control, Controls } from '../../simulation/controls';
import { GameSave } from '../../shell/storage/gameSave';

function coast() {
  const initial = travelTo(
    { ...newJourney(2026), clears: 1, introSeen: true, bosses: { monolith: true, eclipse: true } },
    2,
    'entrance',
  )!;
  const events: GameEvent[] = [];
  const w = new World(initial.seed, (e) => events.push(e), 'field', {
    ...initial,
    introSeen: true,
  });
  return { w, events, field: w.field! };
}
it('완만한 길은 상하층을 잇고 낮은 물가의 이음새에는 발을 붙인다', () => {
  const { w, field } = coast();
  const path = field.traversal;
  const y = field.terrain.getTerrainHeight(-5, -126);
  Object.assign(w, { x: -5, z: -126, ground: y });
  for (let i = 0; i <= 100; i++) {
    w.x = -5 + i * 0.13;
    path.advance(w);
  }
  expect(w.ground).toBeCloseTo(y - 2.4);
  for (let i = 0; i <= 160; i++) {
    w.z = -126 + i * 0.1;
    path.advance(w);
    expect(w.fighter.airborne).toBe(false);
    expect(w.ground).toBe(field.terrain.getTerrainHeight(w.x, w.z));
  }
});
it.each([
  [0, 0, 1],
  [10, 0, 0],
  [0, 1, 0],
])('파도는 건넌 뒤 다시 맞지 않는다 %#', (x, jump, hits) => {
  const { w, field, events } = coast();
  const z = field.monolith.z + 6;
  w.x = x!;
  w.z = z;
  w.flight.floor = field.terrain.getTerrainHeight(w.x, z);
  w.ground = w.flight.floor + jump!;
  w.barrage.tide(w, 0, field.monolith.z, 'black', Math.PI);
  for (w.tick = 1; w.tick <= 100; w.tick++) w.barrage.update(w, w.x, w.z);
  expect(events.filter((e) => e.type === 'HIT')).toHaveLength(hits!);
});
it('반전 대기 중 슬롯 교체와 재사용 뒤에도 같은 색의 생존탄만 한 번 돌아온다', () => {
  const shots = new ProjectilePool(2);
  for (const color of ['white', 'black'] as const)
    shots.spawn(color, 24, 1, 0, 10, 0, 0, 1, 0.3, 500, 0, true);
  expect(shots.turnAtRim(1, 0, 0, 23)).toBe(true);
  shots.remove(0);
  for (let i = 0; i < 41; i++) expect(shots.turnAtRim(0, 0, 0, 23)).toBe(true);
  expect(shots.turnAtRim(0, 0, 0, 23)).toBe(false);
  expect(shots.vx[0]).toBe(-10);
  expect(shots.black[0]).toBe(1);
  expect(shots.turnAtRim(0, 0, 0, 23)).toBe(false);
  shots.remove(0);
  shots.spawn('white', 25, 1, 0, 10, 0, 0);
  expect(shots.turnAtRim(0, 0, 0, 23)).toBe(false);
});
it('물길지기를 꺾고 저장한 뒤 중간 비석을 향한 물길이 열린다', () => {
  const { w, field } = coast();
  field.monolith.active = true;
  field.monolith.defeated(w);
  const saved = new GameSave(() => ({
    getItem: () => JSON.stringify(w.campaign!.snapshot()),
    setItem: () => {},
  })).read()!;
  expect(saved.shortcutOpen).toBe(true);
  const back = new World(saved.seed, () => {}, 'field', saved);
  const input = new Controls();
  input.set(control.interact, true);
  back.advance(input);
  input.set(control.lock, true);
  back.advance(input);
  input.set(control.up, true);
  back.advance(input);
  input.set(control.confirm, true);
  back.advance(input);
  expect(back.field!.current.kind).toBe('midpoint');
});

it('반전 전 흡수한 탄은 귀환하지 않는다', () => {
  const { w, field } = coast();
  const shots = w.barrage.shots;
  Object.assign(w, { x: 0, z: field.eclipse.z, facing: 0 });
  const input = new Controls();
  input.set(control.guard, true);
  w.advance(input);
  shots.spawn('white', 0, 1.1, w.z - 0.6, 0, 0, 11, 10, 0.35, 510, 0, true);
  w.barrage.update(w, w.x, w.z);
  expect(shots.count).toBe(0);
  expect(w.fighter.gauge).toBeGreaterThan(0);
  for (let i = 0; i < 360; i++) w.barrage.update(w, w.x, w.z);
  expect(shots.count).toBe(0);
});
