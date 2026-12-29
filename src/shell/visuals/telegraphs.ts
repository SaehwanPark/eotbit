import { contactTicks, parryTicks } from '../../simulation/charge';
import { createWaves } from './waves';
import { emitLight } from '../engine/bloom';
import {
  AdditiveBlending,
  BoxGeometry,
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
import type { FieldEnemy } from '../../simulation/field/fieldEnemy';
import { hasTargetMarker } from '../targetMarker';
import { beamFx, contactPoint, guardRadius } from './beam';
import type { Watch } from './watch/post';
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

export type GroundCharge = {
  x: number;
  y: number;
  z: number;
  outer: number;
  inner: number;
  flash: boolean;
  elapsed: number;
};

function chargeSignal(scene: Scene, world: World, atGate: boolean, approach: boolean) {
  const finHeight = 1,
    crownScale = 0.46;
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
  const original = { outer: signal.geometry, field: halo.geometry, inner: second.geometry };
  // Keep the two timing circles when a pursuer comes between the
  // player and the camera. Its projected size can fill the view.
  const fine = approach
    ? {
        outer: new TorusGeometry(1, 0.013, 8, 96),
        field: new RingGeometry(0.966, 1.036, 96),
        inner: new TorusGeometry(0.84, 0.008, 6, 96),
      }
    : original;
  const floorBand = atGate
    ? {
        outer: new TorusGeometry(1, 0.016, 8, 128),
        field: new RingGeometry(0.952, 1.05, 128),
        inner: second.geometry,
      }
    : original;
  const streak = new Mesh(new BoxGeometry(0.045, 0.045, 1), translucent(0xffb428, 0.86));
  const other = streak.clone();
  if (import.meta.env?.DEV) {
    signal.name = 'ChargeSignal';
    second.name = 'ChargeCountdown';
  }
  const rings = new Group();
  rings.add(signal, halo, second);
  charge.add(rings, streak, other);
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
      fieldEnemy = false,
      floor?: number,
      redraw = false,
      patrol?: FieldEnemy,
    ) {
      charge.visible = true;
      charge.position.set(x, y, z);
      charge.rotation.y = -angle;
      const left = contactTicks(world, charge.position, angle, duration - elapsed, fieldEnemy);
      const rush = elapsed >= duration;
      const flash = left <= parryTicks;
      const r = 1.55 - Math.min(1, elapsed / duration) * 0.48;
      const inner = r - Math.min(0.49, Math.max(0, left - parryTicks) * 0.025);
      if (floor !== undefined && redraw) {
        charge.visible = false;
        if (Number.isFinite(left))
          return { x, y: floor + 0.069, z, outer: r * size, inner: inner * size, flash, elapsed };
        return;
      }
      charge.scale.setScalar(size);
      // On the approach the ram's full-size clock cuts through the floor and
      // behind the player's shoulder. Pin its lower edge just above the fins.
      // Leave room for the target's health bar and keep the original clock
      // when there is no headroom at the top of the view.
      const crown =
        patrol?.spawn.role === 'ram' &&
        !hasTargetMarker(world, patrol) &&
        world.view.contains(x, y, z) &&
        world.view.contains(x, y + finHeight + 2.1 * r * crownScale, z);
      const shape = floor !== undefined ? floorBand : patrol && !crown ? fine : original;
      second.geometry = shape.inner;
      signal.geometry = shape.outer;
      halo.geometry = patrol ? fine.field : shape.field;
      rings.scale.setScalar(crown ? crownScale : 1);
      rings.rotation.x = floor === undefined ? 0 : -Math.PI / 2;
      rings.position.y =
        floor !== undefined ? (floor + 0.069 - y) / size : crown ? finHeight + r * crownScale : 0;
      signal.visible = halo.visible = second.visible = Number.isFinite(left);
      signal.scale.setScalar(r);
      halo.scale.setScalar(r);
      second.scale.setScalar(inner / 0.84);
      signal.material.color.setHex(flash ? 0xfffbd2 : 0xffbd32);
      halo.material.opacity =
        (patrol ? 0.574 : 1) * (flash ? 0.84 : 0.21 + 0.1 * Math.sin(elapsed * 0.58));
      const length = Math.min(4, (elapsed - duration + 1) * 0.4) / size;
      // The gate's streaks are drawn from the two travelling wedges.
      streak.visible = other.visible = rush && floor === undefined;
      if (streak.visible)
        for (const trail of [streak, other]) {
          trail.position.set(trail === streak ? -1 : 1, 0, length / 2);
          const width = patrol ? 0.426 : 1;
          trail.scale.set(width, width, length);
        }
      return;
    },
  };
}

export function createTelegraphs(
  scene: Scene,
  world: World,
  atGate = false,
  watch?: Pick<Watch, 'has'> | null,
) {
  const waves = createWaves(scene, world);
  const beams = world.barrage.beams.map((beam) => beamFx(scene, beam));
  const warnings = Array.from({ length: world.field ? 8 : 1 }, (_, i) =>
    chargeSignal(scene, world, atGate && i === 0, !!watch),
  );
  const guard = new Group();
  const shield = new Mesh(
    new SphereGeometry(guardRadius, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.29),
    translucent(0x54dfff, 0.1),
  );
  shield.rotation.x = -Math.PI / 2;
  const boundary = new Mesh(new TorusGeometry(1.01, 0.017, 5, 56), translucent(0xbdffff, 0.85));
  boundary.position.z = -0.79;
  const aura = new Mesh(new SphereGeometry(guardRadius, 32, 20), translucent(0x6cffff, 0.12));
  const flash = new Mesh(new RingGeometry(0.8, 1, 32), translucent(0xc8ffff, 0.8));
  flash.material.blending = AdditiveBlending;
  flash.position.z = -1;
  const lens = new Group();
  lens.add(shield, boundary, flash);
  guard.add(lens, aura);
  scene.add(guard);

  return (lumen = false): GroundCharge | undefined => {
    let floor: GroundCharge | undefined;
    waves(lumen);
    for (const show of beams) show(world, lumen);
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
        floor = warnings[i++]!.show(
          boss.x,
          boss.heightAt(tick),
          boss.z,
          boss.angle,
          tick - boss.warningAt,
          boss.warningLength,
          boss.kind === 'monolith' ? 2.3 : boss.kind === 'eclipse' ? 1.47 : 1.7,
          false,
          atGate && boss.kind === 'monolith' ? boss.ground : undefined,
          lumen,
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
            1,
            true,
            undefined,
            false,
            watch?.has(enemy) ? enemy : undefined,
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
    if (lumen) {
      guard.visible = false;
      return floor;
    }
    const guarding = fighter.action.kind === 'GUARD';
    const active = tick < fighter.auraUntil;
    const elapsed = tick - fighter.defenseAt;
    const { absorbing, absorbedAt } = world.barrage;
    const age = tick - fighter.perfectBeamAt;
    const perfect = absorbing && fighter.perfectBeamAt >= absorbedAt && age < 18;
    const impact =
      elapsed < 10 &&
      !(fighter.lastDefense === 'PIERCE' && fighter.lastDefenseSource !== 'wave') &&
      fighter.lastDefense !== 'HIT' &&
      fighter.lastDefense !== 'EVADE' &&
      fighter.lastDefense !== 'ABSORB_BEAM' &&
      fighter.lastDefense !== 'PERFECT_BEAM';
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
    if (absorbing) {
      contactPoint(lens.position, world);
      lens.position.y -= hazards.playerHeight;
      lens.position.z += guardRadius;
    } else lens.position.set(0, 0, 0);
    shield.material.opacity = absorbing ? 0.064 : 0.1;
    boundary.material.opacity = absorbing ? 0.45 : 0.85;
    lens.scale.z = absorbing ? 0.73 : 1;
    if (absorbing) lens.position.z -= guardRadius * (1 - lens.scale.z);
    flash.visible = absorbing ? perfect : impact;
    flash.position.z = absorbing ? -guardRadius : -1;
    flash.scale.setScalar(perfect ? 0.61 + age * 0.059 : 0.23 + elapsed * 0.088);
    flash.material.color.set(color);
    flash.material.opacity = perfect ? 1 - age / 18 : Math.max(0, 0.96 - elapsed * 0.09);
    return;
  };
}
