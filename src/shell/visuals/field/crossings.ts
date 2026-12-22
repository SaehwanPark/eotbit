import {
  BoxGeometry,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Color,
  InstancedMesh,
  Object3D,
  OctahedronGeometry,
  type Texture,
  type Scene,
} from 'three';
import { emitLight } from '../../engine/bloom';
import { stoneAt } from '../../../domain/world/crossings';
import type { Field } from '../../../simulation/field/field';
import { supports } from '../../../simulation/field/traversal';
import type { World } from '../../../simulation/worldRuntime';

export function createCrossings(scene: Scene, field: Field, stone: Texture) {
  const { sections, terraces } = field.traversal;
  const cube = new BoxGeometry();
  const rock = new InstancedMesh(
    cube,
    new MeshStandardMaterial({ map: stone, roughness: 0.92 }),
    320,
  );
  const inlay = new InstancedMesh(cube, new MeshBasicMaterial(), 380);
  const wind = new InstancedMesh(new OctahedronGeometry(), new MeshBasicMaterial(), 160);
  const batches = [rock, inlay, wind];
  for (const mesh of batches) {
    mesh.frustumCulled = false;
    scene.add(mesh);
  }
  rock.receiveShadow = rock.castShadow = true;
  emitLight(inlay, wind);
  const pose = new Object3D(),
    color = new Color();
  function block(
    mesh: InstancedMesh,
    tint: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    yaw: number,
    tilt = 0,
  ) {
    pose.position.set(x, y, z);
    pose.rotation.set(tilt, yaw, 0, 'YXZ');
    pose.scale.set(w, h, d);
    pose.updateMatrix();
    mesh.setMatrixAt(mesh.count, pose.matrix);
    mesh.setColorAt(mesh.count++, color.setHex(tint));
  }
  return (world: World) => {
    const { tick } = world;
    for (const mesh of batches) mesh.count = 0;
    for (const c of sections) {
      if (Math.hypot(world.x - c.x, world.z - c.z) > 85) continue;
      const angle = Math.atan2(c.ux, c.uz);
      for (const s of c.stones) {
        const p = stoneAt(c, s, tick);
        const age = field.traversal.age(s, tick);
        const active = supports(s, world.fighter.polarity, age);
        const shaking = s.kind === 'fragile' && age >= 0 && age < 65;
        if (!active && s.kind === 'fragile') continue;
        const { x, y, z, width: w, half: h } = p;
        const jitter = shaking ? 0.064 * Math.sin(age * 1.25) : 0;
        const tint = shaking
          ? 0xff4b16
          : s.kind === 'fragile'
            ? 0xff8a43
            : s.kind === 'white'
              ? 0x99ffff
              : s.kind === 'black'
                ? 0xff125d
                : c.optional
                  ? 0xbfa2ff
                  : s.kind === 'fixed'
                    ? 0x8bc6ce
                    : 0x51ffff;
        if (active) {
          block(
            rock,
            s.kind === 'black' ? 0x473457 : 0xc0cfd4,
            x + jitter,
            y - 0.33,
            z,
            2 * w,
            0.66,
            2 * h,
            angle,
          );
          block(rock, 0x707b88, x, y - 0.93, z, 1.65 * w, 0.64, 1.6 * h, angle);
          block(rock, 0x839ba4, x, y - 1.47, z, 1.12 * w, 0.58, 1.11 * h, angle + 0.1);
        }
        for (const side of [-1, 1]) {
          block(
            inlay,
            tint,
            x + side * c.uz * (w - 0.12) + jitter,
            y + 0.015,
            z - side * c.ux * (w - 0.12),
            active ? 0.08 : 0.025,
            0.032,
            2 * h - 0.16,
            angle,
          );
          block(
            inlay,
            tint,
            x + side * c.ux * (h - 0.12),
            y + 0.014,
            z + side * c.uz * (h - 0.12),
            2 * w - 0.18,
            0.03,
            active ? 0.07 : 0.025,
            angle,
          );
          block(
            inlay,
            tint,
            x + side * c.uz * 0.22,
            y + 0.025,
            z - side * c.ux * 0.22,
            0.62,
            0.036,
            0.07,
            angle + side * (active ? -0.64 : 0.64),
          );
        }
        if (
          c.name === '공명 회랑' &&
          s === c.stones.at(-1) &&
          !world.campaign?.data.corridorClaimed
        )
          block(
            wind,
            0xffce62,
            x,
            y + 1.16 + 0.13 * Math.sin(tick * 0.06),
            z,
            0.4,
            0.81,
            0.4,
            tick * 0.05,
          );
      }
    }
    for (const t of terraces) {
      if (Math.hypot(world.x - t.x, world.z - t.z) > 85) continue;
      const angle = Math.atan2(t.ux, t.uz);
      block(rock, 0xa6b8bf, t.x, t.y - 1.64, t.z, 3.5, 3.28, 3.6, angle);
      block(
        rock,
        0xadbcc7,
        t.x + 4.3 * t.ux,
        t.y - 1.8,
        t.z + 4.3 * t.uz,
        3,
        0.38,
        5.92,
        angle,
        Math.atan(0.63),
      );
      for (let i = 1; i <= 2; i++) {
        const dist = 0.85 + 1.8 * i;
        block(
          rock,
          0x94a1ac,
          t.x - t.uz * dist,
          t.y - 1.575 - i * 0.525,
          t.z + t.ux * dist,
          1.8,
          3.15 - i * 1.05,
          2.5,
          angle,
        );
      }
      for (let j = 0; j < 64; j++) {
        const f = ((tick + j * 31) % 108) / 108;
        const a = j * 2.4 + f * 4.5;
        const radius = 0.55 + (j % 9) * 0.086;
        block(
          wind,
          j % 4 === 0 ? 0xa7e7b2 : 0x8de5fc,
          t.wind.x + radius * Math.sin(a),
          t.y - 3.1 + f * 4.48,
          t.wind.z + radius * Math.cos(a),
          0.018,
          j % 4 === 0 ? 0.09 : 0.24,
          0.013,
          a + Math.PI / 2,
          0.52,
        );
      }
    }
    for (const mesh of batches) {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  };
}
