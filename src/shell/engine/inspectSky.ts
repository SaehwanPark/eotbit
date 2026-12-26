import {
  BatchedMesh,
  Raycaster,
  InstancedMesh,
  Matrix4,
  Vector3,
  type Scene,
  type PerspectiveCamera,
} from 'three';
import { stoneAt } from '../../domain/world/crossings';
import { ruin } from '../../domain/world/sky';
import type { World } from '../../simulation/worldRuntime';

// 지금 설 수 있는 면, 이동을 끝낼 곳, 추락 뒤 반대쪽으로 돌아오는 길을 서로 다른 좌표로 확인한다.
export function inspectSky(
  world: World,
  scene: Scene,
  camera: PerspectiveCamera,
  canvas: HTMLCanvasElement,
) {
  const field = world.field;
  if (field?.layout.stageId !== 6) return null;
  const { sections, standing, active, safe } = field.traversal;
  const rock = scene.getObjectByName('SkyPlatform');
  const ledge = scene.getObjectByName('SkyInlay');
  const winds = scene.getObjectByName('SkyDraft');
  if (!(
    rock instanceof InstancedMesh &&
    ledge instanceof InstancedMesh &&
    winds instanceof InstancedMesh
  ))
    throw Error('부유석 묶음 누락');
  const batches = [rock, ledge, winds].map((m) => ({
    count: m.count,
    limit: m.instanceMatrix.count,
  }));
  const matrix = new Matrix4();
  const tops: Vector3[] = [];
  for (let i = 0; i < rock.count; i++) {
    rock.getMatrixAt(i, matrix);
    matrix.premultiply(rock.matrixWorld);
    const height = new Vector3().setFromMatrixColumn(matrix, 1).length();
    if (Math.abs(height - 0.66) < 0.0001) tops.push(new Vector3(0, 0.5, 0).applyMatrix4(matrix));
  }
  const project = (x: number, y: number, z: number) => {
    const p = new Vector3(x, y, z).project(camera);
    return {
      x: ((1 + p.x) * canvas.clientWidth) / 2,
      y: ((1 - p.y) * canvas.clientHeight) / 2,
      depth: p.z,
    };
  };
  // 하층에서 등을 돌리면 상층 지형이 검사와 시점 사이를 막기도 한다. 실제 카메라의 근평면과 잘라 낸 면은 제외한다.
  const hidden: number[] = [];
  if (active && world.ground < active.stones[0]!.y - 1.2) {
    const terrain = scene.getObjectByName('SkyTerrain');
    if (!(terrain instanceof BatchedMesh) || Array.isArray(terrain.material))
      throw Error('하늘의 묘지 지면 누락');
    const { clippingPlanes } = terrain.material;
    for (const height of [0.35, 1.12, 1.74]) {
      const ray = new Vector3(world.x, world.ground + height, world.z).sub(camera.position);
      const cast = new Raycaster(
        camera.position,
        ray.clone().normalize(),
        camera.near,
        ray.length(),
      );
      if (
        cast
          .intersectObject(terrain, false)
          .some((h) => !clippingPlanes?.some((p) => p.distanceToPoint(h.point) < 0))
      )
        hidden.push(height);
    }
  }
  return {
    batches,
    hidden,
    safe,
    standing: standing
      ? [sections.indexOf(standing.section), standing.section.stones.indexOf(standing.stone)]
      : null,
    paths: sections.flatMap((c, index) => {
      if (Math.hypot(world.x - c.x, world.z - c.z) > 55) return [];
      const { y, vent } = ruin(c);
      const lower = active === c && world.ground < c.stones[0]!.y - 1.2;
      const moving = c.stones.flatMap((stone, i) => {
        if (stone.kind !== 'ferry' && stone.kind !== 'lift') return [];
        const p = stoneAt(c, stone, world.tick),
          { x, z, width: w, half: h } = p;
        const error = tops.reduce((min, q) => Math.min(min, q.distanceTo(p)), Infinity);
        const markers = [60, 180].map((t) => {
          const limit = stoneAt(c, stone, t);
          const edge = t === 60 ? 1 : -1;
          return project(limit.x - edge * c.uz * w, limit.y + 0.055, limit.z + edge * c.ux * w);
        });
        const edge = Array.from({ length: 24 }, (_, k) => {
          const v = ((k % 6) + 0.5) / 3 - 1;
          const along = k < 12 ? (k < 6 ? -1 : 1) * (h - 0.12) : v * (h - 0.12);
          const side = k < 12 ? v * (w - 0.12) : (k < 18 ? -1 : 1) * (w - 0.12);
          return project(
            x + c.ux * along + c.uz * side,
            p.y + 0.03,
            z + c.uz * along - c.ux * side,
          );
        });
        return [{ index: i, x, y: p.y, z, error, markers, edge }];
      });
      return [
        {
          index,
          lower,
          kind: c.kind,
          moving,
          vent: project(vent.x, y + 1.5, vent.z),
          rise: c.stones[0]!.y - y,
        },
      ];
    }),
  };
}
