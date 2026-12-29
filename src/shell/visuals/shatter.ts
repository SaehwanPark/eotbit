import { prepareInstanceColor } from '../engine/prepareShaders';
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
  prepareInstanceColor(mesh);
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

  function update(tick: number, inPass = false) {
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
        const lift = inPass
          ? seconds * (0.39 + 0.536 * (i % 6) - 4.9 * seconds)
          : seconds * (1 + (i % 6) - 9.8 * seconds);
        shard.position.set(
          hit.x + Math.cos(angle) * spread,
          hit.y + lift,
          hit.z + Math.sin(angle) * spread,
        );
        shard.rotation.set(angle + seconds * 9, -angle, angle - seconds * 11);
        // Keep the breakup clear of the waiting counter. These thin splinters
        // are already spinning away when its much larger core takes shape.
        if (inPass) shard.scale.set(0.023 * size, (0.059 + 0.017 * (i % 4)) * size, 0.011 * size);
        else shard.scale.set(0.058 * size, 0.2 * size, 0.065 * size);
        shard.updateMatrix();
        const color = hit.polarity === 'black' ? 0xff3774 : 0x6eefff;
        tint.set(i % 4 === 0 ? 0xf0ffff : color);
        if (inPass) {
          if (i % 4 !== 0) tint.set(hit.polarity === 'black' ? 0xff203d : 0x90eaff);
          tint.multiplyScalar((i % 3 === 0 ? 0.143 : 0.982) * size);
        }
        mesh.setColorAt(mesh.count, tint);
        mesh.setMatrixAt(mesh.count++, shard.matrix);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  return { onEvent, update };
}
