import { reflectionGlyph } from '../../domain/bosses/ruler';
import { expect, it } from 'vitest';
import { sceneJourney } from '../../app/playScenes';
import { begin, type Difficulty } from '../../domain/progression/difficulty';
import { duels } from '../../domain/progression/practice';
import { clockAngle, handTouches } from '../../domain/world/capital';
import { intersectsCrack } from '../../domain/world/gorge';
import { Controls } from '../../simulation/controls';
import { World, type GameEvent } from '../../simulation/worldRuntime';

function ruler(stage: 2 | 3 | 4 | 5 | 6, difficulty: Difficulty = 'hard') {
  const data = { ...sceneJourney('complete', 2026)!, rating: begin(difficulty) };
  const events: GameEvent[] = [];
  const w = new World(2026, (e) => events.push(e), 'field', data, duels[stage * 2 - 1]);
  const boss = w.field!.eclipse;
  const input = new Controls();
  const until = (tick: number) => {
    while (w.tick < tick) w.advance(input);
  };
  w.fighter.hp = 8000;
  until(2);
  boss.hp = Math.floor(boss.maxHp * 0.6);
  boss.groggyUntil = 55;
  until(3);
  const age = (n: number) => until(boss.extensionAt! + n);
  return { boss, w, events, age, until };
}
it.each([2, 3, 4, 5, 6] as const)('%i장 주인은 어려움에서만 체력과 연계가 늘어난다', (stage) => {
  const hard = ruler(stage);
  for (const d of ['easy', 'normal'] as const) {
    const basic = ruler(stage, d);
    expect(hard.boss.maxHp).toBe(Math.round(basic.boss.maxHp * 1.2));
    basic.until(248);
    expect(basic.boss.extensionAt).toBeNull();
    expect(basic.events.some((e) => e.type === 'BOSS_CHAIN')).toBe(false);
  }
  hard.until(54);
  expect(hard.events.some((e) => e.type === 'BOSS_CHAIN')).toBe(false);
  if (stage !== 6) {
    hard.age(109);
    expect(hard.events.some((e) => e.type === 'BOSS_CHAIN')).toBe(true);
  }
  hard.w.respawn();
  expect(hard.boss.phase).toBe(1);
  expect(hard.boss.extensionAt).toBeNull();
  expect(hard.boss.sigil).toBe(0);
  expect(hard.boss.lines).toEqual([]);
  expect(hard.boss.fissures).toEqual([]);
  expect(hard.boss.crossing).toBe(false);
  expect(hard.w.barrage.shots.count).toBe(0);
  expect(hard.w.field!.clockwork?.reverseAt ?? null).toBeNull();
});

it('잔물결의 같은 색 탄이 돌아오는 동안 새 역색 사격의 각도는 고정된다', () => {
  const { boss, w, age } = ruler(2);
  age(240);
  const s = w.barrage.shots;
  const turned = Array.from(s.tide.slice(0, s.count)).flatMap((v, i) => (v === 2 ? [i] : []));
  expect(turned.length).toBeGreaterThan(1);
  for (const i of turned) expect(s.black[i]).toBe(Number(boss.polarity === 'black'));
  const line = boss.lines[0]!;
  expect(line.color).not.toBe(boss.polarity);
  w.x += 5;
  age(330);
  expect(boss.lines).toHaveLength(0);
  const newShots = Array.from(s.tide.slice(0, s.count)).flatMap((v, i) => (v === 0 ? [i] : []));
  expect(newShots).toHaveLength(3);
  for (const i of newShots) {
    expect(s.black[i]).toBe(Number(line.color === 'black'));
    expect(s.vx[i]).toBeCloseTo(Math.sin(line.angle) * 14);
    expect(s.vz[i]).toBeCloseTo(-Math.cos(line.angle) * 14);
  }
});
it('불돌의 첫 옆길에서 두 갈래 사이로 갔다가 다시 피할 수 있다', () => {
  const { age, boss } = ruler(3);
  age(0);
  const [first, , right, third] = boss.fissures;
  expect(first && right && third).toBeTruthy();
  expect(intersectsCrack(first!, right!)).toBe(false);
  for (const fissure of boss.fissures.filter((c) => c.order === 2)) {
    expect(intersectsCrack(fissure, first!)).toBe(false);
    expect(fissure.at - first!.at).toBeGreaterThan(
      (60 * Math.hypot(fissure.x - first!.x, fissure.z - first!.z)) / 5,
    );
  }
  expect(intersectsCrack(third!, right!)).toBe(false);
});
it('흰서리 오답 직후에도 두 번째 거울의 본체와 문양이 함께 바뀐다', () => {
  const { age, boss, w } = ruler(4);
  age(42);
  const sigil = boss.sigil,
    copies = boss.drones.slice(0, 2).map((d) => ({ x: d.x, z: d.z }));
  age(170);
  boss.drones[1]!.contact(w.tick + 1, 300, 'white', 1, 0, 1);
  age(171);
  expect(boss.drones.every((d) => !d.hp)).toBe(true);
  age(190);
  expect(boss.drones.filter((d) => d.hp)).toHaveLength(2);
  expect(boss.reflectionAt).toBeGreaterThan(boss.mistakeAt);
  expect(boss.sigil).not.toBe(sigil);
  expect(reflectionGlyph(boss.sigil, 0)).toBe(boss.sigil);
  expect(reflectionGlyph(boss.sigil, 1)).not.toBe(boss.sigil);
  expect(reflectionGlyph(boss.sigil, 2)).not.toBe(boss.sigil);
  expect(copies).toContainEqual({ x: boss.x, z: boss.z });
});
it('금관왕의 무음 박자에서 예고한 위치를 지나면 같은 경로를 거꾸로 돈다', () => {
  const { w, age } = ruler(5);
  const dial = w.field!.clockwork!;
  age(0);
  expect(dial.timing.phase).toBe(120);
  expect(dial.soundedAt).not.toBe(w.tick);
  expect(dial.reversing).toBe(true);
  const next = dial.handAge(60);
  age(40);
  const before = dial.handAge();
  age(60);
  expect(dial.handAge()).toBe(next);
  expect(dial.reversing).toBe(false);
  age(80);
  expect(dial.handAge()).toBe(before);
  const a = clockAngle(before);
  expect(handTouches(dial.handAge(), Math.sin(a) * 6, -Math.cos(a) * 6)).toBe(true);
  expect(handTouches(dial.age, Math.sin(a) * 6, -Math.cos(a) * 6)).toBe(false);
});
it('저녁별이 먼저 도착해도 플레이어가 착지하고 84틱 지나야 교차 사격이 출발한다', () => {
  const { boss, w, until, events, age } = ruler(6);
  until(480);
  expect(boss.crossing).toBe(true);
  expect(w.barrage.shots.count).toBe(0);
  expect(events.some((e) => e.type === 'BOSS_CHAIN')).toBe(false);
  w.x = boss.summit.x;
  w.z = boss.summit.z + 12;
  w.ground = w.flight.floor = boss.summit.elevation;
  until(482);
  expect(boss.elevated).toBe(true);
  expect(boss.lines.map((l) => l.color)).toEqual(['white', 'black']);
  age(83);
  expect(w.barrage.shots.count).toBe(0);
  age(84);
  expect(w.barrage.shots.count).toBe(6);
  expect(boss.lines).toHaveLength(0);
});
