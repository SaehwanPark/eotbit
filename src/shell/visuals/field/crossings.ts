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
import { wall } from '../../../domain/world/ruins';
import { emitLight } from '../../engine/bloom';
import { gust, ruin } from '../../../domain/world/sky';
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
  const inlay = new InstancedMesh(cube, new MeshBasicMaterial(), 560);
  const wind = new InstancedMesh(new OctahedronGeometry(), new MeshBasicMaterial(), 560);
  if (import.meta.env?.DEV && field.layout.stageId === 6) {
    rock.name = 'SkyPlatform';
    inlay.name = 'SkyInlay';
    wind.name = 'SkyDraft';
  }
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
      if (field.shortcut.sky || field.rift) {
        const { y, half, width, vent } = ruin(c);
        block(rock, 0x8178ac, c.x, y - 0.44, c.z, width * 2, 0.88, half * 2, angle);
        for (const side of [-1, 1])
          block(
            inlay,
            0xffc37b,
            c.x + side * c.uz * 4,
            y + 0.03,
            c.z - side * c.ux * 4,
            0.08,
            0.04,
            half * 2,
            angle,
          );
        for (let j = 0; j < 24; j++) {
          const f = ((tick + j * 31) % 84) / 84;
          block(
            wind,
            0x9fffff,
            vent.x + Math.sin(2.4 * j),
            y + 3.5 * f,
            vent.z + Math.cos(2.4 * j),
            0.045,
            0.34,
            0.045,
            angle,
          );
        }
        if (!field.rift && c.kind === 'steps') {
          const breeze = gust(tick);
          if (breeze.warning || breeze.gusting)
            for (let j = 0; j < 60; j++) {
              const phase = ((tick * (breeze.gusting ? 3 : 1) + j * 7) % 60) / 60;
              block(
                wind,
                breeze.warning ? 0xffc165 : 0xe1fcff,
                c.x + breeze.direction * (phase - 0.5) * 10,
                y + 3.7 + (j % 6) * 0.26,
                c.z + ((j * 1.7) % 40) - 20,
                0.52,
                0.044,
                0.038,
                0,
              );
            }
        }
      }
      // 하층에 있는 동안 머리 위 발판으로 인물과 복귀 표식을 가리지 않는다.
      if (
        (field.shortcut.sky || field.rift) &&
        field.traversal.active === c &&
        world.ground < c.stones[0]!.y - 1.2
      )
        continue;
      for (const s of c.stones) {
        const p = stoneAt(c, s, tick);
        if (field.shortcut.sky && (s.kind === 'ferry' || s.kind === 'lift')) {
          for (const t of [60, 180]) {
            const end = stoneAt(c, s, t);
            const side = t === 60 ? 1 : -1;
            block(
              inlay,
              0xffcc92,
              end.x - side * c.uz * s.width,
              end.y + 0.055,
              end.z + side * c.ux * s.width,
              0.12,
              0.1,
              s.half * 2,
              angle,
            );
          }
        }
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
        const safe = field.traversal.safe;
        if (s.kind === 'fixed' && safe.x === x && safe.z === z) {
          for (const side of [-1, 1]) {
            const px = x + side * c.uz * (w - 0.46),
              pz = z - side * c.ux * (w - 0.46);
            block(inlay, 0xffdc88, px, y + 0.04, pz, 0.4, 0.04, 0.4, angle + Math.PI / 4);
            block(rock, 0x344351, px, y + 0.07, pz, 0.23, 0.03, 0.23, angle + Math.PI / 4);
          }
        }
        if (s.updraft) {
          for (let j = 0; j < 22; j++) {
            const f = ((tick + j * 31) % 80) / 80;
            const a = j * 2.4 + f * 3;
            block(
              wind,
              0x8ceaff,
              x + Math.sin(a),
              y + 3.1 * f,
              z + Math.cos(a),
              0.026,
              0.24,
              0.018,
              a,
              0.42,
            );
          }
        }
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
          // 아래쪽 돌과 분리된 테두리가 점프 도중에도 착지 면을 드러낸다.
          block(inlay, tint, x + jitter, y - 0.22, z, 2 * w + 0.018, 0.048, 2 * h + 0.018, angle);
        }
        for (const side of [-1, 1]) {
          if (s === c.stones[0] || s === c.stones.at(-1)) {
            const px = x + side * c.uz * (w + 0.18),
              pz = z - side * c.ux * (w + 0.18);
            block(rock, 0x81949e, px, y - 0.2, pz, 0.58, 2.5, 0.64, angle);
            block(rock, 0x53707a, px, y + 0.85, pz, 0.7, 0.14, 0.73, angle);
            block(inlay, tint, px, y + 1.07, pz, 0.52, 0.042, 0.58, angle);
          }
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
            angle + side * (active ? 0.64 : -0.64),
          );
        }
        if (
          c.kind === 'resonance' &&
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
    if (field.layout.generatorVersion === 5 || field.shortcut.sky) {
      const { lower, upper, riding } = field.shortcut;
      const open = world.campaign!.data.shortcutOpen;
      for (const p of [lower, upper]) {
        if (Math.hypot(p.x - world.x, p.z - world.z) > 85) continue;
        const tint = open ? 0x79f1ff : p === upper ? 0xffcd70 : 0x839aab;
        for (let i = 0; i < 16; i++) {
          const a = (i * Math.PI) / 8;
          const x = p.x + Math.sin(a) * 1.6,
            z = p.z + Math.cos(a) * 1.6;
          block(rock, 0x465b68, x, p.y - 0.08, z, 0.6, 0.3, 0.45, a);
          block(inlay, tint, x, p.y + 0.09, z, 0.55, 0.03, i % 4 ? 0.09 : 0.4, a);
        }
        if (!open) {
          block(
            wind,
            tint,
            p.x,
            p.y + 1.24 + 0.13 * Math.sin(tick * 0.05),
            p.z,
            0.38,
            0.74,
            0.38,
            tick * 0.025,
          );
          continue;
        }
        for (let i = 0; i < 44; i++) {
          const f = ((tick + 29 * i) % 90) / 90;
          const a = i * 2.4 + f * 5.2;
          const r = 1.45 - f * 0.51;
          block(
            wind,
            tint,
            p.x + r * Math.sin(a),
            p.y + f * 5.5,
            p.z + r * Math.cos(a),
            0.028,
            0.4,
            0.02,
            a + Math.PI / 2,
            0.66,
          );
        }
      }
      if (riding) {
        for (let i = 0; i < 30; i++) {
          const a = i * 2.4 + tick * 0.07;
          const f = ((tick + i * 19) % 48) / 48;
          block(
            wind,
            0x90edff,
            world.x + Math.sin(a),
            world.ground + 2.6 * f - 1.7,
            world.z + Math.cos(a),
            0.025,
            0.32,
            0.02,
            a + Math.PI / 2,
            0.84,
          );
        }
      }
      if (field.eclipse.crossing) {
        const { vent, initialArena } = field.eclipse;
        for (let i = 0; i < 46; i++) {
          const a = i * 2.4;
          block(
            wind,
            0x8cffff,
            vent.x + Math.sin(a) * 2,
            initialArena.elevation + ((tick + i * 7) % 90) / 18,
            vent.z + Math.cos(a) * 2,
            0.056,
            0.57,
            0.042,
            a,
          );
        }
      }
    }
    if (field.layout.generatorVersion === 5) {
      const shelf = field.traversal.shelf;
      block(rock, 0x83a7ac, shelf.x, shelf.y - 0.42, shelf.z, 8, 0.84, 10, 0);
      block(rock, 0x445670, shelf.x, shelf.y - 1.6, shelf.z, 7.1, 1.55, 9, 0);
      for (const side of [-1, 1])
        block(inlay, 0x86dacf, shelf.x + side * 3.88, shelf.y + 0.02, shelf.z, 0.09, 0.04, 9.8, 0);
      for (let j = 0; j < 24; j++) {
        const f = ((tick + j * 31) % 108) / 108;
        block(
          wind,
          0x8de5fc,
          shelf.x + Math.sin(j * 2.4 + f * 4),
          shelf.y + 4.5 * f,
          shelf.z + Math.cos(j * 2.4 + f * 4),
          0.03,
          0.25,
          0.02,
          j * 2.4,
          0.48,
        );
      }
    }
    for (const t of terraces) {
      if (Math.hypot(world.x - t.x, world.z - t.z) > 85) continue;
      const angle = Math.atan2(t.ux, t.uz);
      const w = wall(t);
      block(rock, 0x7a8794, w.x, w.y, w.z, w.width * 2, w.height * 2, w.half * 2, angle);
      block(rock, 0x98a6a8, w.x, w.y + 1.45, w.z, 3.58, 0.18, 0.9, angle);
      block(inlay, 0x639aaf, w.x, w.y + 1.18, w.z, 3.41, 0.049, 0.85, angle);
      block(rock, 0xa6b8bf, t.x, t.y - 0.18, t.z, 3.5, 0.36, 3.6, angle);
      block(rock, 0x68848c, t.x, t.y - 0.31, t.z, 3.66, 0.1, 3.74, angle);
      block(inlay, 0x86dacf, t.x, t.y - 0.16, t.z, 3.52, 0.044, 3.65, angle);
      for (const side of [-1, 1]) {
        const x = t.x - 1.82 * t.ux + side * 1.38 * t.uz;
        const z = t.z - 1.82 * t.uz - side * 1.38 * t.ux;
        block(rock, 0x78919a, x, t.y - 1.97, z, 0.42, 2.94, 0.28, angle);
        block(inlay, 0x6edbc5, x, t.y - 1.36, z, 0.085, 1.42, 0.3, angle);
      }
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
