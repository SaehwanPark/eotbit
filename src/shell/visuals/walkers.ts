import { prepareInstanceColor } from '../engine/prepareShaders';
import {
  BoxGeometry,
  OctahedronGeometry,
  MeshStandardMaterial,
  MeshBasicMaterial,
  Object3D,
  Color,
  InstancedMesh,
  type Scene,
} from 'three';
import type { Watch } from './watch/post';
import type { World } from '../../simulation/worldRuntime';
import { emitLight } from '../engine/bloom';

// 어깨, 갑주, 발은 같은 금속을 공유하고 실루엣 안의 발광부만 속성색으로 그린다.
export function createWalkers(scene: Scene, world: World, watch?: Watch | null) {
  const walkers = world.field?.enemies.filter((e) => e.walking && !watch?.has(e)) ?? [];
  if (!walkers.length) return () => {};
  const steel = new MeshStandardMaterial({ metalness: 0.48, roughness: 0.42 });
  const plate = new InstancedMesh(new BoxGeometry(), steel, walkers.length * 24);
  const crystal = new InstancedMesh(new OctahedronGeometry(0.65), steel, walkers.length * 12);
  const glow = new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial(), walkers.length * 8);
  const batches = [plate, crystal, glow];
  for (const mesh of batches) {
    scene.add(mesh);
    prepareInstanceColor(mesh);
    mesh.frustumCulled = false;
    mesh.castShadow = mesh !== glow;
  }
  emitLight(glow);
  const root = new Object3D(),
    part = new Object3D(),
    tone = new Color(),
    light = new Color();
  function draw(
    mesh: InstancedMesh,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rx = 0,
    rz = 0,
    ry = 0,
  ) {
    part.position.set(x, y, z);
    part.scale.set(w, h, d);
    part.rotation.set(rx, ry, rz, 'YXZ');
    part.updateMatrix();
    part.matrix.premultiply(root.matrix);
    mesh.setMatrixAt(mesh.count, part.matrix);
    mesh.setColorAt(mesh.count++, mesh === glow ? light : tone);
  }
  return () => {
    for (const mesh of batches) mesh.count = 0;
    for (const e of walkers) {
      if (e.hp <= 0 || Math.hypot(world.x - e.x, world.z - e.z) > 46) continue;
      const beast = e.spawn.role === 'beast',
        white = e.polarity === 'white',
        tick = world.tick;
      const ready = e.mode === 'windup',
        rush = e.mode === 'rush' || e.mode === 'warning';
      const age = tick - e.warningAt;
      const load = ready ? Math.min(1, age / 28) : 0;
      const step =
        e.mode === 'idle' && e.striding
          ? 0.53 * Math.sin(tick * 0.12 + e.id)
          : e.mode === 'pursue' || e.mode === 'return'
            ? Math.sin(tick * 0.23 + e.id)
            : 0;
      const hit = Math.max(0, 1 - (tick - e.lastHit) / 9);
      const h = (beast ? 1 : 1.25) + Math.abs(step) * 0.07 - (e.groggyUntil > tick ? 0.43 : 0);
      root.position.set(e.x + e.forceX * hit, e.ground, e.z + e.forceZ * hit);
      root.rotation.y =
        e.mode === 'idle'
          ? e.look
          : ready || rush
            ? -e.angle
            : Math.atan2(world.x - e.x, world.z - e.z);
      if (ready || rush) root.rotation.y += Math.PI;
      root.updateMatrix();
      tone.setHex(white ? 0xa3bfce : 0x322d45).multiplyScalar(1 + hit * 3);
      light.setHex(white ? 0x70f5ff : 0xff1052).multiplyScalar(1 + 3 * load);
      draw(crystal, 0, h, 0, 0.93, beast ? 0.84 : 1.05, beast ? 1.82 : 0.62, -load * 0.26);
      const alloy = white ? 0x406475 : 0x161324;
      const shell = white ? 0xc4e2ea : 0x4a405a;
      tone.setHex(alloy);
      draw(plate, 0, h - 0.34, 0, 0.46, 0.32, beast ? 1.06 : 0.34);
      draw(plate, 0, h + 0.36, beast ? 0.62 : 0, 0.26, 0.52, 0.31, beast ? 0.94 : 0);
      tone.setHex(shell).multiplyScalar(1 + hit * 2);
      const head =
          h -
          (beast && e.mode === 'idle' ? 0.2 + 0.09 * e.pulse : 0) +
          (beast ? 0.2 : 0.58) +
          load * 0.24,
        nose = beast ? 0.89 : 0.09;
      draw(crystal, 0, head, nose, 0.55, 0.58, 0.61);
      draw(glow, 0, head, nose + 0.26, 0.37, 0.062, 0.095);
      draw(glow, 0, h, beast ? 0.54 : 0.34, 0.11, 0.46, 0.1, 0, 0.3);
      for (const side of [-1, 1]) {
        tone.setHex(shell).multiplyScalar(1 + hit * 2);
        draw(glow, side * 0.42, h + 0.2, beast ? 0.59 : 0.28, 0.23, 0.049, 0.077, 0, side * 0.54);
        draw(crystal, side * 0.41, h + 0.17, beast ? 0.32 : 0, 0.48, 0.65, 0.6, 0, side * 0.5);
        draw(crystal, side * 0.23, head + 0.23, nose - 0.06, 0.15, 0.58, 0.2, -0.56, -side * 0.34);
        for (const end of beast ? [-1, 1] : [1]) {
          const stride = side * step * end,
            front = beast ? 0.51 * end : 0;
          const lift = Math.max(0, stride) * 0.21 + (beast && end > 0 ? load * 0.56 : 0);
          const x = side * (beast ? 0.34 : 0.23);
          tone.setHex(alloy);
          draw(
            plate,
            x,
            h - 0.45 + lift * 0.5,
            front + stride * 0.14,
            0.24,
            0.56,
            0.25,
            -stride * 0.56,
          );
          tone.setHex(shell);
          draw(crystal, x, 0.36 + lift, front + stride * 0.23, 0.27, 0.7, 0.32, 0.19);
          tone.setHex(alloy);
          draw(plate, x, 0.12 + lift, front + stride * 0.29 + 0.09, 0.24, 0.19, 0.43);
        }
        if (!beast) {
          draw(plate, side * 0.48, h - 0.1, 0.13, 0.19, 0.65, 0.22, -0.43);
          draw(glow, side * 0.25, h - 0.43, 0.14, 0.062, 0.23, 0.08, 0, side * 0.25);
        } else {
          draw(glow, side * 0.15, head - 0.08, nose + 0.21, 0.044, 0.19, 0.064, -0.2, -side * 0.48);
        }
      }
      if (!beast) {
        const sweep = age >= 32 && age < 44 ? 1 - (age - 32) / 12 : 0;
        const turn = load * 1.3 - 1.45 * sweep;
        draw(plate, 0.52, 1.05, 0.37, 0.5, 0.09, 0.12);
        draw(
          glow,
          0.52 + Math.sin(turn) * 0.85,
          1.06,
          0.4 + Math.cos(turn) * 0.85,
          0.09,
          0.11,
          1.82,
          0,
          0,
          turn,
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
