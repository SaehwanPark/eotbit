import { prepareInstanceColor } from '../engine/prepareShaders';
import {
  Color,
  DynamicDrawUsage,
  InstancedMesh,
  MeshBasicMaterial,
  Object3D,
  OctahedronGeometry,
  Vector3,
  type PerspectiveCamera,
  type Scene,
} from 'three';
import type { GameEvent, World } from '../../simulation/worldRuntime';
import { hazards } from '../../domain/combat/constants';
import { beamEndpoint, guardRadius } from './beam';
import { emitLight } from '../engine/bloom';
import {
  absorbPattern,
  fracturePattern,
  sparkPattern,
  slashPattern,
  redSlashPattern,
  starRays,
  type ContactPattern,
} from './contactPatterns';

const bursts = 10;
const count = 19;
const life = 14;
const cyan = 0x96faff,
  red = 0xff2766;
const up = new Vector3(0, 1, 0);

type ContactMode = 'burst' | 'perfect' | 'parry' | ContactPattern;
type ContactSpot = {
  start: number;
  center: Vector3;
  tint: number;
  power: number;
  cut: number;
  rising: boolean;
  facing: number;
  mode: ContactMode;
};

export function createContact(scene: Scene, world: World) {
  const makeSpot = (): ContactSpot => ({
    start: -Infinity,
    center: new Vector3(),
    tint: cyan,
    power: 1,
    cut: 0,
    rising: false,
    facing: 0,
    mode: 'burst',
  });
  const spots = Array.from({ length: bursts }, makeSpot);
  const fragments = new InstancedMesh(
    new OctahedronGeometry(1),
    new MeshBasicMaterial(),
    count * (1 + bursts + world.barrage.beams.length),
  );
  prepareInstanceColor(fragments);
  fragments.instanceMatrix.setUsage(DynamicDrawUsage);
  if (import.meta.env?.DEV) fragments.name = 'ImpactFragments';
  fragments.frustumCulled = false;
  scene.add(fragments);
  emitLight(fragments);
  const ray = new Object3D(),
    direction = new Vector3(),
    color = new Color();
  const end = new Vector3();
  let slot = 0;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let shake = -Infinity;

  let amplitude = 0;
  function kick(tick: number, strength: number) {
    if (tick - shake < 9 && amplitude >= strength) return;
    shake = tick;
    amplitude = strength;
  }

  function onEvent(event: GameEvent) {
    if (event.type === 'RESTART') {
      for (const spot of spots) spot.start = -Infinity;
      shake = -Infinity;
      return;
    }
    if (event.type === 'POLARITY_SWITCHED') {
      for (const spot of spots) if (spot.cut) spot.start = -Infinity;
      return;
    }
    if (event.type === 'MELEE_HIT' && !event.first) return;
    const spot = spots[slot]!;
    switch (event.type) {
      case 'GUARD_BREAK':
        kick(event.tick, 0.06);
        return;
      case 'BLOCK':
      case 'HIT':
      case 'PIERCE':
        if (event.source === 'beam') return;
        if (world.fighter.reaction?.tick === event.tick)
          kick(event.tick, event.type === 'BLOCK' ? 0.017 : 0.035);
        if (event.shot) {
          spot.mode = fracturePattern;
          spot.tint = event.shot.polarity === 'white' ? cyan : red;
          spot.power = 1;
          break;
        }
        if (event.type === 'HIT' || world.fighter.reaction?.tick !== event.tick) return;
        spot.mode = 'burst';
        spot.center.set(
          world.x + 0.73 * Math.sin(world.facing),
          world.ground + 1.38,
          world.z - 0.73 * Math.cos(world.facing),
        );
        spot.tint = event.type === 'BLOCK' ? cyan : red;
        spot.power = 0.62;
        break;
      case 'BEAM_START':
      case 'SLAM':
        kick(event.tick, 0.027);
        return;
      case 'MELEE_HIT':
      case 'SLASH_HIT':
      case 'HOMING_HIT': {
        spot.center.set(event.x, event.y, event.z);
        spot.tint = event.castPolarity === 'black' ? red : cyan;
        if (event.type === 'SLASH_HIT') {
          spot.mode = spot.tint === red ? redSlashPattern : slashPattern;
        } else if (event.type === 'HOMING_HIT') {
          spot.mode = sparkPattern;
          if (spot.tint === cyan) spot.tint = 0x10cfff;
        } else spot.mode = 'burst';
        const heavy =
          event.type === 'SLASH_HIT' || (event.type === 'MELEE_HIT' && event.comboStep === 3);
        spot.power = (heavy ? 1.13 : 0.78) * (event.weak ? 1.36 : 1);
        if (event.type !== 'HOMING_HIT' && event.first) kick(event.tick, 0.035 * spot.power);
        break;
      }
      case 'ENEMY_PARRIED':
      case 'PERFECT_ABSORB':
      case 'ABSORB':
        if (event.type === 'ENEMY_PARRIED') spot.mode = 'parry';
        else if (event.type === 'PERFECT_ABSORB') spot.mode = 'perfect';
        else spot.mode = absorbPattern;
        if (event.type === 'ENEMY_PARRIED') kick(event.tick, 0.05);
        spot.power = event.type === 'ABSORB' ? 1.22 : 1;
        spot.center.set(
          world.x + 1.14 * Math.sin(world.facing),
          world.ground + 1.17,
          world.z - 1.14 * Math.cos(world.facing),
        );
        spot.tint = world.fighter.polarity === 'black' ? red : cyan;
        break;
      default:
        return;
    }
    spot.facing = world.facing;
    if ('shot' in event && event.shot) {
      const { x, y, z } = event.shot;
      const radius = event.type === 'HIT' ? hazards.playerRadius : guardRadius;
      spot.center.set(
        world.x + x * radius,
        world.ground + hazards.playerHeight + y * radius,
        world.z + z * radius,
      );
      spot.facing = Math.atan2(x, -z);
    }
    spot.rising = event.type === 'MELEE_HIT' && event.comboStep === 2;
    spot.cut = 0;
    if (
      event.type === 'MELEE_HIT' &&
      world.fighter.action.kind === 'ATTACK' &&
      !world.fighter.action.aerial
    ) {
      spot.cut = event.weak ? 1 : -1;
    }
    spot.start = event.tick;
    slot = (slot + 1) % bursts;
  }

  function burst(center: Vector3, age: number, tint: number, sustained: boolean, power = 1) {
    for (let i = 0; i < count; i++) {
      const t = sustained ? ((age + i * 3) % life) / life : age / life;
      const a = 2.4 * i + (sustained ? Math.floor((age + i * 3) / life) * 2 : 0);
      const along = (i % 5) * 0.24 - 0.48;
      const stream = sustained && i % 3 !== 0;
      const distance = stream
        ? 0.16 * Math.sin(t * Math.PI)
        : (0.09 + t * (1.04 + 0.16 * (i % 6))) * (sustained ? 0.38 : 1);
      direction.set(Math.cos(a), Math.sin(a), along).applyAxisAngle(up, -world.facing);
      ray.position.copy(center).addScaledVector(direction, distance * power);
      if (stream) {
        direction.set(-0.39, -0.34, 0.62).applyAxisAngle(up, -world.facing);
        ray.position.addScaledVector(direction, t);
      } else ray.position.y -= 0.36 * t * t;
      ray.quaternion.setFromUnitVectors(up, direction.normalize());
      const size = (sustained ? 1.63 - 0.86 * t : 1 - 0.78 * t) * power;
      ray.scale.set(0.017 * size, (0.08 + 0.029 * (i % 4)) * size, 0.013 * size);
      ray.updateMatrix();
      let burstTint = tint;
      if (stream && tint === cyan) burstTint = 0x10cfff;
      else if (i % 4 === 0) burstTint = 0xfff3cd;
      color.setHex(burstTint).multiplyScalar(2.6);
      fragments.setColorAt(fragments.count, color);
      fragments.setMatrixAt(fragments.count++, ray.matrix);
    }
  }

  // 한 번 생긴 흡수·해방 궤적은 이후에 검사의 방향이나 검 색이 바뀌어도 유지한다.
  function emitPattern(spot: ContactSpot, age: number, pattern: ContactPattern) {
    const { center, tint, facing, power } = spot;
    const t = age / pattern.duration;
    if (t >= 1) return;
    const fade = 1 - pattern.fadeRate * t;
    color.setHex(tint).multiplyScalar(pattern.brightness);
    for (const seed of pattern.seeds) {
      direction.set(seed.x, seed.y, seed.z).applyAxisAngle(up, -facing).normalize();
      ray.position.copy(center).addScaledVector(direction, (seed.radius + seed.travel * t) * power);
      ray.quaternion.setFromUnitVectors(up, direction);
      const size = fade * seed.scale * power;
      ray.scale.set(pattern.width * size, pattern.height * size, pattern.depth * size);
      ray.updateMatrix();
      fragments.setColorAt(fragments.count, color);
      fragments.setMatrixAt(fragments.count++, ray.matrix);
    }
  }

  function star(center: Vector3, age: number, tint: number, parry: boolean, facing: number) {
    const t = age / (parry ? 9 : 10);
    if (t >= 1) return;
    const fade = 1 - t;
    for (const raySeed of starRays) {
      const radius = parry ? 0.12 + 0.76 * t : raySeed.radius + raySeed.travel * t;
      direction.set(raySeed.x, raySeed.y, raySeed.z).applyAxisAngle(up, -facing);
      ray.position.copy(center).addScaledVector(direction, radius);
      ray.quaternion.setFromUnitVectors(up, direction.normalize());
      const size = fade * raySeed.scale;
      ray.scale.set(0.032 * size, (parry ? 0.25 : 0.46) * size, 0.022 * size);
      ray.updateMatrix();
      const highlight = tint === cyan && raySeed.highlight ? 0xffffff : tint;
      color.setHex(highlight).multiplyScalar(parry ? 2.5 : 3.1);
      fragments.setColorAt(fragments.count, color);
      fragments.setMatrixAt(fragments.count++, ray.matrix);
    }
  }

  // 반발은 손 쪽으로 되튀고 절단은 적중점 양쪽으로 벌어진다. 첫 표적의 방향을 유지한다.
  function clash(spot: ContactSpot, age: number) {
    const weak = spot.cut > 0;
    const t = age / (weak ? 8 : 6);
    if (t >= 1) return;
    for (let i = 0; i < (weak ? 12 : 9); i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const main = i < 2;
      const size = (1 - t) * (main ? 1 : 0.51);
      if (weak) {
        const slope = (spot.rising ? 0.32 : 0.64) + (main ? 0 : 0.41 * Math.sin(i * 4));
        direction.set(side, side * slope, 0.09 + 0.16 * Math.sin(2 * i));
      } else {
        const angle = i * 2.4;
        direction.set(0.65 * Math.cos(angle), 0.65 * Math.sin(angle), 0.76);
      }
      direction.normalize().applyAxisAngle(up, -spot.facing);
      const radius = weak
        ? 0.28 + t * (0.56 + (i % 4) * 0.13)
        : 0.095 + (0.43 + (i % 3) * 0.16) * t;
      ray.position.copy(spot.center).addScaledVector(direction, radius);
      ray.quaternion.setFromUnitVectors(up, direction);
      ray.scale.set(0.034 * size, (weak ? 0.35 : 0.18) * size, 0.028 * size);
      ray.updateMatrix();
      color.setHex(main && weak ? 0xebffff : spot.tint).multiplyScalar(main ? 2.8 : 1.72);
      fragments.setColorAt(fragments.count, color);
      fragments.setMatrixAt(fragments.count++, ray.matrix);
    }
  }

  function update(camera: PerspectiveCamera, replaced = false) {
    const { tick, barrage } = world;
    const age = tick - shake;
    if (age < 9 && !reducedMotion.matches) {
      const amount = (1 - age / 9) ** 2 * amplitude;
      camera.translateX(Math.cos(age * 2.8) * amount);
      camera.translateY(Math.sin(age * 3.4) * amount);
    }
    fragments.count = 0;
    if (replaced) {
      fragments.visible = false;
      return;
    }
    for (const spot of spots) {
      const elapsed = tick - spot.start;
      if (elapsed >= life) continue;
      if (spot.cut) clash(spot, elapsed);
      else if (spot.mode === 'burst') burst(spot.center, elapsed, spot.tint, false, spot.power);
      else if (spot.mode === 'perfect' || spot.mode === 'parry') {
        star(spot.center, elapsed, spot.tint, spot.mode === 'parry', spot.facing);
      } else emitPattern(spot, elapsed, spot.mode);
    }
    for (const b of barrage.beams) {
      if (!b.active || !b.blocked) continue;
      beamEndpoint(end, world, b);
      const tint = b.color === 'black' ? red : cyan;
      burst(end, tick - b.firesAt, tint, true);
      const entry = tick - world.fighter.perfectBeamAt;
      if (entry < life && world.fighter.perfectBeamAt >= barrage.absorbedAt)
        star(end, entry, tint, false, world.facing);
      break;
    }
    const loss = tick - world.fighter.fallenAt;
    if (world.fighter.hp <= 0 && world.campaign?.data.echo && loss >= 52 && loss < 102) {
      const t = (loss - 52) / 50;
      for (let i = 0; i < count; i++) {
        const angle = i * 2.4 + 2 * t;
        const r = 0.18 + t * (0.53 + (i % 4) * 0.32);
        ray.position.set(
          world.x + Math.cos(angle) * r,
          world.ground + 0.36 + t * (0.8 + (i % 5) * 0.47),
          world.z + Math.sin(angle) * r,
        );
        ray.scale.set(0.036, 0.086, 0.036).multiplyScalar(1 - t);
        ray.rotation.set(t, angle, angle * 0.3);
        ray.updateMatrix();
        fragments.setColorAt(
          fragments.count,
          color.setHex(i % 2 === 0 ? cyan : 0xfff2ca).multiplyScalar(2.4),
        );
        fragments.setMatrixAt(fragments.count++, ray.matrix);
      }
    }
    fragments.visible = fragments.count > 0;
    if (!fragments.visible) return;
    fragments.instanceMatrix.needsUpdate = true;
    if (fragments.instanceColor) fragments.instanceColor.needsUpdate = true;
  }
  return { onEvent, update };
}
