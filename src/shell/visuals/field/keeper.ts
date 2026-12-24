import {
  ConeGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  RingGeometry,
  type Scene,
} from 'three';
import type { World } from '../../../simulation/worldRuntime';

const tau = Math.PI * 2;
function outline(sides: number, color: number) {
  const mesh = new Mesh(
    new RingGeometry(0.9, 1, sides),
    new MeshBasicMaterial({ color, side: DoubleSide }),
  );
  mesh.rotation.z = sides === 3 ? Math.PI / 2 : 0;
  return mesh;
}

export function keeperSigns(scene: Scene, body: Group, world: World) {
  const field = world.field!,
    boss = field.monolith;
  if (field.snow) {
    const bell = new Group(),
      white = outline(4, 0xbdffff),
      black = outline(3, 0xff3976);
    white.position.x = -0.68;
    black.position.x = 0.68;
    bell.add(white, black);
    bell.scale.setScalar(0.73);
    bell.position.set(0, 1.6, 1.35);
    body.add(bell);
    return () => {
      bell.visible = boss.active && !!boss.bell;
      white.visible = boss.bell === 'both';
      black.scale.setScalar(boss.bell === 'black' ? 1.3 : 0.83);
      black.position.x = boss.bell === 'black' ? 0 : 0.8;
    };
  }
  if (!field.shortcut.sky && field.layout.stageId !== 2) return;
  const safe = new Group(),
    edge = outline(56, 0x78ffdc),
    diamond = outline(4, 0xc6fff6);
  edge.rotation.x = diamond.rotation.x = -Math.PI / 2;
  const signal = outline(4, 0x8affeb);
  safe.add(edge, diamond, signal);
  scene.add(safe);
  const dust = field.shortcut.sky
    ? new InstancedMesh(
        new ConeGeometry(0.052, 1, 4),
        new MeshBasicMaterial({
          color: 0xe4dfff,
          transparent: true,
          opacity: 0.8,
          depthWrite: false,
        }),
        64,
      )
    : null;
  const pose = new Object3D();
  if (dust) {
    dust.frustumCulled = false;
    scene.add(dust);
  }
  return () => {
    const target = boss.refuge;
    safe.visible = boss.active && !!target;
    if (dust) dust.visible = boss.active && boss.gustSide !== 0;
    if (!boss.active || !target) return;
    safe.position.set(target.x, target.ground + 0.085, target.z);
    edge.scale.setScalar(target.radius);
    diamond.scale.setScalar(1.5);
    const beat = Math.sin((tau * world.tick) / 54);
    signal.position.y = 1.4 + 0.24 * beat;
    signal.rotation.y = -world.yaw;
    signal.scale.setScalar(0.54 + 0.07 * beat);
    if (!dust) return;
    // 먼지의 끝은 카메라를 돌려도 실제 밀리는 방향을 향한다.
    pose.rotation.z = (-boss.gustSide * Math.PI) / 2;
    for (let i = 0; i < dust.count; i++) {
      const phase = ((world.tick * (1 + 0.15 * (i % 3)) + i * 43) % 96) / 96;
      const x = boss.gustSide * (phase - 0.5) * 38;
      const z = ((i * 17) % 37) - 18;
      pose.position.set(
        boss.arena.x + x,
        boss.arena.elevation + 0.4 + (i % 6) * 0.47 + Math.sin(tau * phase) * 0.28,
        boss.arena.z + z,
      );
      pose.scale.set(1, 1.5 + Math.sin(phase * Math.PI) * 2, 1);
      pose.updateMatrix();
      dust.setMatrixAt(i, pose.matrix);
    }
    dust.instanceMatrix.needsUpdate = true;
  };
}
