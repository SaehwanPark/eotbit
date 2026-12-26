import {
  Color,
  InstancedMesh,
  Matrix4,
  Light,
  PointLight,
  Vector3,
  type Group,
  type PerspectiveCamera,
  type Scene,
} from 'three';
import type { World } from '../../simulation/worldRuntime';
import { floorAt } from '../visuals/bladeFloor';
import { bladeBase, bladeLength } from '../visuals/bladeTrail';
import { gripSpacing } from '../visuals/grip';

// 수동 재생에서만, 실제 렌더 직후의 삼차원 위치와 바닥 투영을 CSS 픽셀로 대조한다.
export function inspectFrame(
  world: World,
  scene: Scene,
  camera: PerspectiveCamera,
  blade: Group,
  length: number,
  canvas: HTMLCanvasElement,
) {
  function sample(position: Vector3, held = false) {
    const { x, y, z } = position;
    // 지형의 높이장만 쓰면 끊긴 발판의 빈자리에도 투영점이 잡힌다.
    const surface = held
      ? floorAt(world, x, z)
      : (world.field?.traversal.surface(world, { x, z }) ?? 0);
    const floor = Number.isFinite(surface) ? surface : null;
    function screen(point: Vector3) {
      const p = point.project(camera);
      return {
        x: ((1 + p.x) * canvas.clientWidth) / 2,
        y: ((1 - p.y) * canvas.clientHeight) / 2,
        depth: p.z,
      };
    }
    return {
      x,
      y,
      z,
      floor,
      center: screen(position),
      ground: floor === null ? null : screen(new Vector3(x, floor, z)),
    };
  }

  function grip(localY: number) {
    return sample(new Vector3(0, localY, 0).applyMatrix4(blade.matrixWorld), true);
  }
  let lights = 0,
    pointLights = 0;
  const cores = [];
  const transform = new Matrix4();
  for (const name of ['DroneCoreWhite', 'DroneCoreBlack']) {
    const core = scene.getObjectByName(name);
    if (!(core instanceof InstancedMesh) || !core.visible) continue;
    for (let i = 0; i < core.count; i++) {
      core.getMatrixAt(i, transform);
      transform.premultiply(core.matrixWorld);
      const aim = new Vector3(0, 0, 1).transformDirection(transform);
      cores.push({
        black: name === 'DroneCoreBlack',
        ...sample(new Vector3().setFromMatrixPosition(transform)),
        dx: aim.x,
        dy: aim.y,
        dz: aim.z,
      });
    }
  }
  const lenses = [];
  const lens = scene.getObjectByName('DroneLens');
  if (lens instanceof InstancedMesh && lens.visible) {
    const color = new Color();
    for (let i = 0; i < lens.count; i++) {
      lens.getMatrixAt(i, transform);
      lens.getColorAt(i, color);
      const center = new Vector3().setFromMatrixPosition(transform.premultiply(lens.matrixWorld));
      lenses.push({ x: center.x, y: center.y, z: center.z, black: color.r > color.b });
    }
  }
  scene.traverseVisible((object) => {
    if (object instanceof Light) lights++;
    if (object instanceof PointLight) pointLights++;
  });
  const shots = world.barrage.shots;
  return {
    tick: world.tick,
    lights,
    pointLights,
    cores,
    lenses,
    blade: {
      white: world.fighter.polarity === 'white',
      left: grip(-gripSpacing),
      right: grip(0),
      base: grip(bladeBase),
      length,
      sample: grip(bladeBase + bladeLength * length * 0.7),
      tip: grip(bladeBase + bladeLength * length),
      fullTip: grip(bladeBase + bladeLength),
    },
    shots: Array.from({ length: shots.count }, (_, index) => ({
      index,
      black: !!shots.black[index],
      radius: shots.radius[index],
      previous: { x: shots.prevX[index]!, y: shots.prevY[index]!, z: shots.prevZ[index]! },
      velocity: { x: shots.vx[index]!, y: shots.vy[index]!, z: shots.vz[index]! },
      ...sample(new Vector3(shots.x[index], shots.y[index], shots.z[index])),
    })),
  };
}
