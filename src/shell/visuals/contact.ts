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
import { beamEndpoint } from './beam';
import { emitLight } from '../engine/bloom';

const bursts = 10;
const count = 19;
const life = 14;
const cyan = 0x96faff,
  red = 0xff2766;
const up = new Vector3(0, 1, 0);

export function createContact(scene: Scene, world: World) {
  const spots = Array.from({ length: bursts }, () => ({
    start: -Infinity,
    center: new Vector3(),
    tint: cyan,
  }));
  const fragments = new InstancedMesh(
    new OctahedronGeometry(1),
    new MeshBasicMaterial(),
    count * (bursts + world.barrage.beams.length),
  );
  fragments.instanceMatrix.setUsage(DynamicDrawUsage);
  fragments.frustumCulled = false;
  scene.add(fragments);
  emitLight(fragments);
  const ray = new Object3D(),
    direction = new Vector3(),
    color = new Color();
  const end = new Vector3();
  let slot = 0;
  let shake = -Infinity;

  function onEvent(event: GameEvent) {
    if (event.type === 'RESTART') {
      for (const spot of spots) spot.start = -Infinity;
      shake = -Infinity;
      return;
    }
    const spot = spots[slot]!;
    switch (event.type) {
      case 'BEAM_START':
      case 'SLAM':
        shake = event.tick;
        return;
      case 'MELEE_HIT':
      case 'SLASH_HIT':
      case 'HOMING_HIT': {
        const target = world.enemies.find((enemy) => enemy.id === event.target);
        if (!target) return;
        spot.center.set(target.x, target.heightAt(world.tick), target.z);
        spot.tint =
          (event.type === 'MELEE_HIT' ? world.fighter.polarity : event.castPolarity) === 'black'
            ? red
            : cyan;
        break;
      }
      case 'ENEMY_PARRIED':
      case 'PERFECT_ABSORB':
      case 'PERFECT_BEAM':
      case 'ABSORB':
      case 'BLOCK':
        if (event.type === 'ENEMY_PARRIED') shake = event.tick;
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
    spot.start = event.tick;
    slot = (slot + 1) % bursts;
  }

  function burst(center: Vector3, age: number, tint: number, sustained: boolean) {
    for (let i = 0; i < count; i++) {
      const t = sustained ? ((age + i * 3) % life) / life : age / life;
      const a = 2.4 * i + (sustained ? Math.floor((age + i * 3) / life) * 2 : 0);
      const along = (i % 5) * 0.24 - 0.48;
      const distance = (0.09 + t * (1.04 + 0.16 * (i % 6))) * (sustained ? 0.73 : 1);
      direction.set(Math.cos(a), Math.sin(a), along).applyAxisAngle(up, -world.facing);
      ray.position.copy(center).addScaledVector(direction, distance);
      ray.position.y -= 0.36 * t * t;
      ray.quaternion.setFromUnitVectors(up, direction.normalize());
      const size = 1 - 0.78 * t;
      ray.scale.set(0.017 * size, (0.08 + 0.029 * (i % 4)) * size, 0.013 * size);
      ray.updateMatrix();
      color.setHex(i % 4 === 0 ? 0xfff3cd : tint).multiplyScalar(2.6);
      fragments.setColorAt(fragments.count, color);
      fragments.setMatrixAt(fragments.count++, ray.matrix);
    }
  }

  function update(camera: PerspectiveCamera) {
    const { tick, barrage } = world;
    const age = tick - shake;
    if (age < 9) {
      const amount = (1 - age / 9) * 0.027;
      camera.translateX(Math.cos(age * 2.8) * amount);
      camera.translateY(Math.sin(age * 3.4) * amount);
    }
    fragments.count = 0;
    for (const spot of spots) {
      if (tick - spot.start < life) burst(spot.center, tick - spot.start, spot.tint, false);
    }
    for (const b of barrage.beams) {
      if (!b.active || !b.blocked) continue;
      beamEndpoint(end, world, b);
      burst(end, tick - b.firesAt, b.color === 'black' ? red : cyan, true);
    }
    fragments.visible = fragments.count > 0;
    if (!fragments.visible) return;
    fragments.instanceMatrix.needsUpdate = true;
    if (fragments.instanceColor) fragments.instanceColor.needsUpdate = true;
  }
  return { onEvent, update };
}
