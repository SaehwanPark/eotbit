import { expect, it } from 'vitest';
import { begin, type Difficulty } from '../../domain/progression/difficulty';
import { newJourney } from '../../domain/progression/journey';
import { Controls } from '../../simulation/controls';
import { World, type GameEvent } from '../../simulation/worldRuntime';

function duel(difficulty: Difficulty, ruler = false) {
  const events: GameEvent[] = [];
  const w = new World(2026, (e) => events.push(e), 'field', {
    ...newJourney(2026),
    introSeen: true,
    rating: begin(difficulty),
    bosses: { monolith: ruler, eclipse: false },
  });
  const boss = ruler ? w.field!.eclipse : w.field!.monolith;
  w.x = boss.x;
  w.z = boss.z + 10;
  w.fighter.hp = 5000;
  const input = new Controls();
  const until = (tick: number) => {
    while (w.tick < tick) w.advance(input);
  };
  until(1);
  return { w, boss, events, until };
}
it.each(['easy', 'normal', 'hard'] as const)(
  '증원과 추가 연계는 어려움에서만 활성화된다 · %s',
  (d) => {
    const { w, boss, until } = duel(d);
    const f = w.field!;
    expect(f.enemies).toHaveLength(d === 'hard' ? 60 : 48);
    expect(
      f.enemies.filter((e) => e.spawn.site.id === 1 && e.spawn.site.kind === 'arena'),
    ).toHaveLength(3);
    expect(boss.maxHp).toBe(d === 'hard' ? 2160 : 1800);
    boss.hp = boss.maxHp * 0.25;
    boss.groggyUntil = 90;
    until(89);
    expect(boss.groggyUntil).toBe(90);
    expect(w.barrage.beams[0]!.active).toBe(false);
    until(90);
    expect(boss.extensionAt).toBe(d === 'hard' ? 90 : null);
    if (d !== 'hard') return;
    const color = boss.polarity;
    expect(boss.cue).toContain('돌격');
    until(210);
    expect(boss.polarity).not.toBe(color);
    expect(w.barrage.beams[0]!.color).toBe(boss.polarity);
    until(510);
    expect(boss.cue).toContain('지면파');
    w.respawn();
    expect(boss.extensionAt).toBeNull();
    expect(boss.cue).toBe('');
    expect(w.barrage.beams[0]!.active).toBe(false);
  },
);
it('혼색 드론은 사망 반격 대상에서 제외하고 재도전 시 회수한다', () => {
  const { w, boss, events, until } = duel('hard', true);
  expect(boss.maxHp).toBe(3600);
  boss.hp = 1080;
  until(4);
  const drones = w.field!.eclipse.drones;
  expect(new Set(drones.map((d) => d.polarity)).size).toBe(2);
  drones[0]!.contact(5, 100, 'black', 1, 0, 0);
  until(10);
  expect(events.some((e) => e.type === 'COUNTER_WARNING')).toBe(false);
  w.respawn();
  expect(drones.every((d) => d.hp === 0)).toBe(true);
  expect(boss.extensionAt).toBeNull();
});
