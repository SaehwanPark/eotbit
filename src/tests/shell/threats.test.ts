import { sceneJourney } from '../../app/playScenes';
import { Scene, Vector3 } from 'three';
import { begin } from '../../domain/progression/difficulty';
import { newJourney } from '../../domain/progression/journey';
import { duels } from '../../domain/progression/practice';
import { Controls } from '../../simulation/controls';
import { expect, it } from 'vitest';
import { ThreatCompass } from '../../shell/ui/threats';
import { createTelegraphs } from '../../shell/visuals/telegraphs';
import { onApproach } from '../../shell/visuals/watch/post';
import { World } from '../../simulation/worldRuntime';

function ramWarning() {
  const world = new World(2026, () => {}, 'field', { ...newJourney(2026), introSeen: true });
  const field = world.field!;
  const ram = field.enemies.find((e) => onApproach(field, e) && e.spawn.role === 'ram')!;
  const scene = new Scene();
  const show = createTelegraphs(scene, world, false, { has: (e) => onApproach(field, e) });
  const outer = scene.getObjectByName('ChargeSignal')!;
  const inner = scene.getObjectByName('ChargeCountdown')!;
  ram.x = world.x;
  ram.z = world.z - 9;
  ram.warnCharge(world, Math.PI);
  world.view.update(world, true);
  return { world, field, ram, show, outer, inner };
}

it('바람길 드론 위 두 원은 접촉 10틱 전에 포개지고 빗나가면 사라진다', () => {
  const { world, field, ram, show, outer, inner } = ramWarning();
  const gap = () =>
    outer.getWorldScale(new Vector3()).y - inner.getWorldScale(new Vector3()).y * 0.84;
  show();
  const base = outer.getWorldPosition(new Vector3()).y - outer.getWorldScale(new Vector3()).y;
  expect(base).toBeGreaterThan(ram.heightAt(world.tick) + 0.8);
  expect(gap()).toBeGreaterThan(0);
  world.tick += 36;
  ram.mode = 'rush';
  ram.z = world.z - 4.31;
  show();
  expect(gap()).toBeGreaterThan(0);
  ram.z += 0.3;
  show();
  expect(gap()).toBeCloseTo(0, 6);
  ram.x += 1.3;
  show();
  expect(outer.visible || inner.visible).toBe(false);

  // The next attacker can take the same pair of meshes.
  ram.mode = 'pursue';
  const beast = field.enemies.find((e) => onApproach(field, e) && e.spawn.role === 'beast')!;
  beast.x = world.x;
  beast.z = world.z - 5;
  beast.warnCharge(world, Math.PI);
  show();
  expect(outer.visible && inner.visible).toBe(true);
  expect(outer.getWorldPosition(new Vector3()).y).toBeCloseTo(beast.ground + 1.36);
  expect(outer.getWorldScale(new Vector3()).y).toBeCloseTo(1.55);
});

it('고정하거나 막 때린 드론의 윗공간은 체력 막대에 남긴다', () => {
  const { world, ram, show, outer } = ramWarning();
  const height = () => {
    show();
    return outer.getWorldPosition(new Vector3()).y - ram.ground;
  };
  world.locked = ram;
  expect(height()).toBeCloseTo(1.36);
  world.locked = null;
  ram.lastHit = world.tick - 99;
  expect(height()).toBeCloseTo(1.36);
  world.tick++;
  expect(height()).toBeGreaterThan(2.36);
  world.pitch = 0.65;
  world.view.update(world, true);
  expect(world.view.contains(ram.x, ram.heightAt(world.tick), ram.z)).toBe(true);
  expect(world.view.contains(ram.x, ram.ground + 3.8, ram.z)).toBe(false);
  expect(height()).toBeCloseTo(1.36);
});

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
