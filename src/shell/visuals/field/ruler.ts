import {
  BoxGeometry,
  ConeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  DoubleSide,
  type Scene,
} from 'three';
import type { World } from '../../../simulation/worldRuntime';

// 역색 사격과 섬의 교차 사격은 탄이 출발할 각도를 그대로 쓴다.
function rail(scene: Scene) {
  const root = new Group();
  const ink = new MeshBasicMaterial({
    transparent: true,
    opacity: 0.86,
    depthWrite: false,
    side: DoubleSide,
  });
  const origin = new Mesh(new RingGeometry(0.62, 0.79, 4), ink);
  origin.position.y = 1.2;
  root.add(origin);
  for (const side of [-1, 0, 1]) {
    const line = new Mesh(new BoxGeometry(0.056, 0.02, 22), ink);
    line.position.set(side * 1.62, 0, -11);
    root.add(line);
  }
  for (let i = 0; i < 5; i++) {
    const arrow = new Mesh(new ConeGeometry(0.34, 0.79, 3), ink);
    arrow.rotation.x = -Math.PI / 2;
    arrow.scale.z = 0.06;
    arrow.position.set(0, 0.03, -(1.6 + i * 4.4));
    root.add(arrow);
  }
  scene.add(root);
  return { root, ink, origin };
}

export function firingLines(scene: Scene, w: World) {
  const field = w.field!;
  if (field.layout.stageId !== 2 && field.layout.stageId !== 6) return;
  const rails = Array.from({ length: field.shortcut.sky ? 2 : 1 }, () => rail(scene));
  return () => {
    const boss = field.eclipse;
    rails.forEach(({ root, ink, origin }, i) => {
      const line = boss.lines[i];
      root.visible = boss.active && !!line;
      if (!root.visible || !line) return;
      root.position.set(line.x, boss.ground + 0.092, line.z);
      root.rotation.y = -line.angle;
      ink.color.setHex(line.color === 'white' ? 0xaaffff : 0xff4087);
      origin.rotation.y = line.angle - w.yaw;
      origin.rotation.z = line.color === 'white' ? 0 : Math.PI / 4;
      origin.scale.setScalar(0.65 + Math.max(0, line.at - w.tick) / 84);
    });
  };
}
