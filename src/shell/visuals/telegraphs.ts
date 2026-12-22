import { emitLight } from '../engine/bloom';
import {
  AdditiveBlending,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  SphereGeometry,
  TorusGeometry,
  type Scene,
} from 'three';
import { hazards } from '../../domain/combat/constants';
import { beamFx } from './beam';
import type { World } from '../../simulation/worldRuntime';

// 단색 전조는 뒷면과 앞면을 나눠 그려도 같은 색이 겹친다.
function translucent(tint: number, opacity: number) {
  return new MeshBasicMaterial({
    color: tint,
    transparent: true,
    opacity,
    depthWrite: false,
    side: DoubleSide,
    forceSinglePass: true,
  });
}

function chargeSignal(scene: Scene) {
  const charge = new Group();
  const signal = new Mesh(
    new TorusGeometry(1, 0.036, 5, 56),
    new MeshBasicMaterial({ color: 0xffbd32 }),
  );
  const halo = new Mesh(new RingGeometry(0.87, 1.12, 48), translucent(0xffac16, 0.28));
  const second = new Mesh(
    new TorusGeometry(0.84, 0.014, 5, 56),
    new MeshBasicMaterial({ color: 0xffedb0 }),
  );
  charge.add(signal, halo, second);
  emitLight(signal);

  scene.add(charge);
  return {
    charge,
    show(
      x: number,
      y: number,
      z: number,
      angle: number,
      elapsed: number,
      duration: number,
      size = 1,
    ) {
      charge.visible = true;
      charge.position.set(x, y, z);
      charge.rotation.y = -angle;
      charge.scale.setScalar((1.55 - Math.min(1, elapsed / duration) * 0.48) * size);
      halo.material.opacity = 0.3 + 0.13 * Math.sin(elapsed * 0.58);
    },
  };
}

export function createTelegraphs(scene: Scene, world: World) {
  const beams = world.barrage.beams.map((beam) => beamFx(scene, beam));
  const warnings = Array.from({ length: world.field ? 8 : 1 }, () => chargeSignal(scene));
  const guard = new Group();
  const shield = new Mesh(
    new SphereGeometry(1.28, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.29),
    translucent(0x54dfff, 0.1),
  );
  shield.rotation.x = -Math.PI / 2;
  const boundary = new Mesh(new TorusGeometry(1.01, 0.017, 5, 56), translucent(0xbdffff, 0.85));
  boundary.position.z = -0.79;
  const aura = new Mesh(new SphereGeometry(1.28, 32, 20), translucent(0x6cffff, 0.12));
  const flash = new Mesh(new RingGeometry(0.8, 1, 32), translucent(0xc8ffff, 0.8));
  flash.material.blending = AdditiveBlending;
  flash.position.z = -1;
  guard.add(shield, boundary, aura, flash);
  scene.add(guard);

  return () => {
    for (const show of beams) show(world);
    const { pattern, tick, fighter } = world;
    for (const warning of warnings) warning.charge.visible = false;
    if (fighter.hp <= 0) {
      guard.visible = false;
      return;
    }
    if (world.field) {
      let i = 0;
      const boss = world.field.boss;
      if (boss && boss.charge !== 'idle')
        warnings[i++]!.show(
          boss.x,
          boss.heightAt(tick),
          boss.z,
          boss.angle,
          tick - boss.warningAt,
          boss.warningLength,
          boss.kind === 'monolith' ? 2.6 : 1.7,
        );
      for (const enemy of world.field.enemies) {
        if (enemy.hp > 0 && (enemy.mode === 'warning' || enemy.mode === 'rush')) {
          warnings[i++]?.show(
            enemy.x,
            enemy.ground + 1.36,
            enemy.z,
            enemy.angle,
            tick - enemy.warningAt,
            36,
          );
        }
      }
    } else if (pattern.charge === 'warning' || pattern.charge === 'rush') {
      warnings[0]?.show(
        pattern.enemy.x,
        1.36,
        pattern.enemy.z,
        pattern.angle,
        tick - pattern.warningAt,
        30,
      );
    }
    const guarding = fighter.action.kind === 'GUARD';
    const active = tick < fighter.auraUntil;
    const elapsed = tick - fighter.defenseAt;
    const impact = elapsed < 10 && fighter.lastDefense !== 'HIT' && fighter.lastDefense !== 'EVADE';
    guard.visible = (guarding || active || impact) && fighter.hp > 0;
    if (!guard.visible) return;
    guard.position.set(world.x, world.ground + hazards.playerHeight, world.z);
    guard.rotation.y = -world.facing;
    const color = fighter.polarity === 'white' ? 0x51e6ff : 0xff2d78;
    shield.visible = boundary.visible = guarding;
    shield.material.color.set(color);
    boundary.material.color.set(color);
    aura.visible = active;
    aura.material.color.set(color);
    flash.visible = impact;
    flash.scale.setScalar(0.23 + elapsed * 0.088);
    flash.material.color.set(color);
    flash.material.opacity = Math.max(0, 0.96 - elapsed * 0.09);
  };
}
