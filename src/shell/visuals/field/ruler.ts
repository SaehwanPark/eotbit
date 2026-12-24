import { lineOffsets } from '../../../domain/bosses/ruler';
import {
  PlaneGeometry,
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
  const origin = new Group();
  const white = new Mesh(new RingGeometry(0.62, 0.79, 4), ink),
    black = new Mesh(new RingGeometry(0.62, 0.79, 3), ink);
  black.rotation.z = Math.PI / 2;
  origin.add(white, black);
  origin.position.y = 1.2;
  root.add(origin);
  const paths = [];
  const arrows = [];
  for (const side of lineOffsets) {
    const line = new Mesh(new PlaneGeometry(0.072, 22, 1, 22).rotateX(-Math.PI / 2), ink);
    line.position.set(side, 0, -11);
    paths.push(line);
    root.add(line);
  }
  for (let i = 0; i < 5; i++) {
    const arrow = new Mesh(new ConeGeometry(0.34, 0.79, 3), ink);
    arrow.rotation.x = -Math.PI / 2;
    arrow.scale.z = 0.06;
    arrow.position.set(0, 0.03, -(1.6 + i * 4.4));
    arrows.push(arrow);
    root.add(arrow);
  }
  scene.add(root);
  return { root, ink, origin, white, black, arrows, paths, at: -1 };
}

export function firingLines(scene: Scene, w: World) {
  const field = w.field!;
  if (field.layout.stageId !== 2 && field.layout.stageId !== 6) return;
  const rails = Array.from({ length: field.shortcut.sky ? 2 : 1 }, () => rail(scene));
  return () => {
    const boss = field.eclipse;
    rails.forEach((rail, i) => {
      const { root, ink, origin, white, black } = rail;
      const line = boss.lines[i];
      root.visible = boss.active && !!line;
      if (!root.visible || !line) return;
      root.position.set(line.x, boss.ground + 0.092, line.z);
      root.rotation.y = -line.angle;
      ink.color.setHex(line.color === 'white' ? 0xaaffff : 0xff4087);
      origin.rotation.y = line.angle - w.yaw;
      white.visible = line.color === 'white';
      black.visible = !white.visible;
      // 귀환탄이 지나는 해안의 경사를 따라 세 줄 모두 발밑에 붙인다.
      if (field.layout.stageId === 2 && rail.at !== line.at) {
        rail.at = line.at;
        const height = (side: number, ahead: number) => {
          const x = line.x + Math.cos(line.angle) * side + Math.sin(line.angle) * ahead;
          const z = line.z + Math.sin(line.angle) * side - Math.cos(line.angle) * ahead;
          return field.terrain.getTerrainHeight(x, z) - boss.ground;
        };
        for (const path of rail.paths) {
          const pos = path.geometry.getAttribute('position');
          for (let j = 0; j < pos.count; j++)
            pos.setY(j, height(path.position.x, 11 - pos.getZ(j)));
          pos.needsUpdate = true;
        }
        for (const arrow of rail.arrows) arrow.position.y = 0.037 + height(0, -arrow.position.z);
      }
      origin.scale.setScalar(0.65 + Math.max(0, line.at - w.tick) / 84);
    });
  };
}
