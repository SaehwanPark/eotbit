import {
  InstancedMesh,
  MeshBasicMaterial,
  Object3D,
  DodecahedronGeometry,
  type Scene,
} from 'three';
import type { GameEvent, World } from '../../simulation/worldRuntime';

export function footDust(scene: Scene, world: World) {
  const dust = new InstancedMesh(
    new DodecahedronGeometry(1),
    new MeshBasicMaterial({ color: 0xc5d4d6, transparent: true, depthWrite: false, opacity: 0.27 }),
    24,
  );
  const streak = new InstancedMesh(
    new DodecahedronGeometry(1),
    new MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0.19 }),
    3,
  );
  dust.frustumCulled = streak.frustumCulled = false;
  scene.add(dust, streak);
  const pose = new Object3D();
  const prints = Array.from({ length: 3 }, () => ({
    x: 0,
    z: 0,
    y: 0,
    tick: -Infinity,
    dash: false,
  }));
  let next = 0;
  return {
    onEvent(event: GameEvent) {
      if (event.type === 'RESTART' || event.type === 'FALLEN')
        for (const p of prints) p.tick = -Infinity;
      if (event.type !== 'FOOTFALL' && event.type !== 'DODGE') return;
      const p = prints[next]!;
      next = (next + 1) % prints.length;
      p.tick = event.tick;
      p.dash = event.type === 'DODGE';
      p.x = event.type === 'FOOTFALL' ? event.x : world.x;
      p.z = event.type === 'FOOTFALL' ? event.z : world.z;
      p.y = world.field?.terrain.getTerrainHeight(p.x, p.z) ?? 0;
    },
    update() {
      dust.count = streak.count = 0;
      for (const p of prints) {
        const t = (world.tick - p.tick) / 16;
        if (t >= 1) continue;
        for (let i = 0; i < 8; i++) {
          const a = i * 2.4,
            r = (0.04 + t * (0.25 + 0.08 * (i % 4))) * (p.dash ? 2 : 1);
          const s = (1 - t) * (p.dash ? 0.16 : 0.073);
          pose.position.set(
            p.x + Math.sin(a) * r,
            p.y + 0.046 + t * 0.046 * (i % 5),
            p.z + Math.cos(a) * r,
          );
          pose.scale.set(s, s * 0.49, s);
          pose.rotation.set(0, a, 0);
          pose.updateMatrix();
          dust.setMatrixAt(dust.count++, pose.matrix);
        }
        if (!p.dash || t >= 0.69) continue;
        const dx = world.x - p.x,
          dz = world.z - p.z;
        const length = Math.hypot(dx, dz);
        if (length < 0.1) continue;
        streak.material.color.setHex(world.fighter.polarity === 'white' ? 0xafffff : 0xff6699);
        for (let i = 0; i < 3; i++) {
          const k = 0.77 + i * 0.06;
          pose.position.set(p.x + k * dx, world.ground + 0.42 + 0.28 * i, p.z + k * dz);
          pose.rotation.y = Math.atan2(dx, dz);
          pose.scale.set(0.17 * (1 - t), 0.05 * (1 - t * 1.4), length * (0.27 - i * 0.04));
          pose.updateMatrix();
          streak.setMatrixAt(streak.count++, pose.matrix);
        }
      }
      for (const mesh of [dust, streak]) {
        mesh.visible = mesh.count > 0;
        if (mesh.visible) mesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
