import { sceneJourney } from '../../app/playScenes';
import { begin } from '../../domain/progression/difficulty';
import { duels } from '../../domain/progression/practice';
import { Controls } from '../../simulation/controls';
import { expect, it } from 'vitest';
import { ThreatCompass } from '../../shell/ui/threats';
import { World } from '../../simulation/worldRuntime';

it('화면 안의 탄과 빗나가거나 멀어지는 탄은 숨기고 시점을 돌리면 뒤쪽을 알린다', () => {
  const world = new World(2026, () => {}),
    compass = new ThreatCompass();
  const { shots } = world.barrage;
  shots.spawn('white', 0, 1.1, -6, 0, 0, 11);
  shots.spawn('black', 11, 1.1, 5, 10, 0, 0);
  shots.spawn('white', -12, 1.1, 0, 14, 0, 0);
  shots.spawn('black', 0, 1.1, 10, 0, 0, -2);
  compass.update(world);
  expect(compass.signals.filter(Boolean)).toEqual([]);
  world.yaw = Math.PI;
  world.view.update(world, true);
  compass.update(world);
  expect(compass.signals.filter(Boolean)).toEqual(['white']);
  expect(compass.signals[6]).toBe('white');
});

it('왼쪽과 오른쪽을 구별하고 같은 방향에서는 돌격과 빔을 먼저 알린다', () => {
  const world = new World(2026, () => {}),
    compass = new ThreatCompass();
  const { shots, beams } = world.barrage;
  shots.spawn('black', 11, 1.1, 5, -10, 0, 0);
  shots.spawn('white', -11, 1.1, 5, 10, 0, 0);
  compass.update(world);
  expect(compass.signals[3]).toBe('black');
  expect(compass.signals[9]).toBe('white');
  beams[0]!.aim(world, 11, 5, -Math.PI / 2, 'white', 90);
  compass.update(world);
  expect(compass.signals[3]).toBe('beam-white');
  const { pattern } = world;
  pattern.enemy.x = 11;
  pattern.enemy.z = 5;
  pattern.angle = -Math.PI / 2;
  pattern.charge = 'warning';
  compass.update(world);
  expect(compass.signals[3]).toBe('charge');
  pattern.charge = 'return';
  world.barrage.clear();
  compass.update(world);
  expect(compass.signals.filter(Boolean)).toEqual([]);
});

it('시야 밖 쇠뿔은 빗나간 돌진 표시를 지우고 새 조준에 맞춰 다시 알린다', () => {
  const save = { ...sceneJourney('complete', 2026)!, rating: begin('hard') };
  const w = new World(2026, () => {}, 'field', save, duels[4]);
  const controls = new Controls(),
    compass = new ThreatCompass();
  const boss = w.field!.monolith;
  w.advance(controls);
  boss.hp = boss.maxHp / 2;
  const at = (age: number) => {
    while (w.tick < age + 2) w.advance(controls);
    w.yaw = Math.atan2(w.x - boss.x, boss.z - w.z);
    w.view.update(w, true);
    compass.update(w);
    return compass.signals[6];
  };
  expect(at(18)).toBe('charge');
  w.x += 7;
  expect(at(35)).toBeNull();
  expect(at(180)).toBe('charge');
  expect(boss.warningAt).toBe(w.tick);
});
