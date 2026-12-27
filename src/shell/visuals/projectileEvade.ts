import {
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  QuadraticBezierCurve3,
  Vector3,
  type Scene,
} from 'three';
import { hazards } from '../../domain/combat/constants';
import type { GameEvent, World } from '../../simulation/worldRuntime';

const life = 4;
const sections = 14;
// 바깥까지 빛을 번지게 하되 끝에는 탄두나 섬광을 남기지 않는다.
const profile = [
  [-1, 0],
  [-0.33, 0.17],
  [-0.13, 0.76],
  [0, 1],
  [0.13, 0.76],
  [0.33, 0.17],
  [1, 0],
] as const;

function createTrace(scene: Scene) {
  const strip = new PlaneGeometry(1, 1, profile.length - 1, sections);
  const positions = strip.getAttribute('position');
  const colors = new Float32BufferAttribute(new Float32Array(positions.count * 4), 4);
  for (let i = 0; i < positions.count; i++) {
    const u = Math.floor(i / profile.length) / sections;
    const [, alpha] = profile[i % profile.length]!;
    colors.setXYZW(i, 1, 1, 1, alpha * Math.min(1, u * 2.8));
  }
  strip.setAttribute('color', colors);
  const material = new MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  });
  material.forceSinglePass = true;
  const mesh = new Mesh(strip, material);
  mesh.frustumCulled = mesh.visible = false;
  scene.add(mesh);
  return { mesh, positions, path: new QuadraticBezierCurve3(), tick: -Infinity };
}

export function createProjectileEvade(scene: Scene, world: World) {
  const traces = [createTrace(scene)];
  const normal = new Vector3(),
    side = new Vector3();
  const point = new Vector3(),
    tangent = new Vector3(),
    width = new Vector3();

  function onEvent(event: GameEvent) {
    if (event.type === 'RESTART') {
      for (const trace of traces) trace.tick = -Infinity;
      return;
    }
    if (event.type !== 'EVADE' || event.source !== 'projectile' || event.counter || !event.shot)
      return;
    let trace = traces.find((item) => event.tick - item.tick >= life);
    if (!trace) {
      trace = createTrace(scene);
      traces.push(trace);
    }
    const { x, y, z, polarity } = event.shot;
    trace.tick = event.tick;
    trace.mesh.material.color
      .setHex(polarity === 'white' ? 0x82f6ff : 0xff225b)
      .multiplyScalar(1.7);
    // 정면은 칼과 반대쪽으로 비킨다. 이후 검사와 카메라가 움직여도 입사점과 빠져나갈 쪽은 고정한다.
    trace.mesh.position.set(world.x, world.ground + hazards.playerHeight, world.z);
    normal.set(x, y, z);
    side.set(Math.cos(world.yaw), 0, Math.sin(world.yaw));
    if (side.dot(normal) < 0.01) side.negate();
    const { v0, v1, v2 } = trace.path;
    v0.copy(normal)
      .multiplyScalar(hazards.playerRadius + hazards.projectileRadius)
      .addScaledVector(side, 0.16);
    v1.copy(normal).multiplyScalar(0.4).addScaledVector(side, 0.82);
    v2.copy(normal).projectOnPlane(side).multiplyScalar(-0.46).addScaledVector(side, 0.74);
    v0.y += 0.24;
    v1.y += 0.21;
    v2.y -= 0.19;
  }

  function update() {
    const { view } = world;
    for (const { mesh, positions, path, tick } of traces) {
      const elapsed = world.tick - tick;
      mesh.visible = elapsed >= 0 && elapsed < life;
      if (!mesh.visible) continue;
      // 입사 쪽 꼬리가 어깨 바깥쪽 끝을 따라잡는다. 다섯 틱 간격의 두 탄 사이에는 한 틱을 비운다.
      const progress = elapsed / (life - 1);
      const tail = 0.6 * progress;
      const head = 0.76 + 0.24 * progress;
      mesh.material.opacity = 1 - elapsed / life;
      for (let i = 0; i <= sections; i++) {
        const u = i / sections;
        const t = tail + u * (head - tail);
        path.getPoint(t, point);
        tangent.lerpVectors(path.v1, path.v2, t).sub(point);
        width.set(view.x, view.y, view.z).sub(mesh.position).sub(point).cross(tangent);
        width.setLength(0.072 * Math.sin(Math.PI * u) * (1 - 0.4 * progress));
        for (let j = 0; j < profile.length; j++) {
          const [d] = profile[j]!;
          positions.setXYZ(
            i * profile.length + j,
            point.x + width.x * d,
            point.y + width.y * d,
            point.z + width.z * d,
          );
        }
      }
      positions.needsUpdate = true;
    }
  }
  return { onEvent, update };
}
