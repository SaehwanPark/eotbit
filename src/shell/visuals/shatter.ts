import { emitLight } from '../engine/bloom';
import {
  Color,
  DynamicDrawUsage,
  InstancedMesh,
  MeshBasicMaterial,
  Object3D,
  OctahedronGeometry,
  type Scene,
} from 'three';
import type { GameEvent } from '../../simulation/events';
import { HZ } from '../../simulation/fixedLoop';

type Defeat = Extract<GameEvent, { type: 'DEFEATED' }>;
const pieces = 17;
const duration = 26;

export function createShatter(scene: Scene, capacity: number) {
  const defeats: Defeat[] = [];
  const mesh = new InstancedMesh(
    new OctahedronGeometry(1),
    new MeshBasicMaterial(),
    capacity * pieces,
  );
  mesh.frustumCulled = false;
  emitLight(mesh);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  scene.add(mesh);
  const shard = new Object3D();
  const tint = new Color();

  function onEvent(event: GameEvent) {
    if (event.type === 'RESTART') defeats.length = 0;
    if (event.type !== 'DEFEATED') return;
    if (defeats.length === capacity) defeats.shift();
    defeats.push(event);
  }

  function update(tick: number) {
    while (defeats[0] && tick - defeats[0].tick >= duration) defeats.shift();
    mesh.visible = defeats.length > 0;
    if (!mesh.visible) return;
    mesh.count = 0;
    for (const hit of defeats) {
      // 사망 순간의 좌표와 틱을 사용해 프레임을 건너뛰어도 같은 위치에 파편을 그린다.
      const seconds = (tick - hit.tick) / HZ;
      const size = 1 - (tick - hit.tick) / duration;
      for (let i = 0; i < pieces; i++) {
        const angle = i * 2.4 + hit.target;
        const spread = 0.16 + seconds * (2.8 + (i % 5));
        const lift = seconds * (1 + (i % 6) - 9.8 * seconds);
        shard.position.set(
          hit.x + Math.cos(angle) * spread,
          hit.y + lift,
          hit.z + Math.sin(angle) * spread,
        );
        shard.rotation.set(angle + seconds * 9, -angle, angle - seconds * 11);
        shard.scale.set(0.058 * size, 0.2 * size, 0.065 * size);
        shard.updateMatrix();
        const color = hit.polarity === 'black' ? 0xff3774 : 0x6eefff;
        mesh.setColorAt(mesh.count, tint.set(i % 4 === 0 ? 0xf0ffff : color));
        mesh.setMatrixAt(mesh.count++, shard.matrix);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  return { onEvent, update };
}
