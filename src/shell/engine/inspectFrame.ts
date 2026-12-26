import { Light, PointLight, Vector3, type Group, type PerspectiveCamera, type Scene } from 'three';
import type { World } from '../../simulation/worldRuntime';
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
  function sample(position: Vector3) {
    const { x, y, z } = position;
    const floor = world.field?.terrain.getTerrainHeight(x, z) ?? 0;
    function screen(point: Vector3) {
      const p = point.project(camera);
      return {
        x: ((1 + p.x) * canvas.clientWidth) / 2,
        y: ((1 - p.y) * canvas.clientHeight) / 2,
        depth: p.z,
      };
    }
    return { x, y, z, floor, center: screen(position), ground: screen(new Vector3(x, floor, z)) };
  }

  function grip(localY: number) {
    return sample(new Vector3(0, localY, 0).applyMatrix4(blade.matrixWorld));
  }
  let lights = 0,
    pointLights = 0;
  scene.traverseVisible((object) => {
    if (object instanceof Light) lights++;
    if (object instanceof PointLight) pointLights++;
  });
  const shots = world.barrage.shots;
  return {
    tick: world.tick,
    lights,
    pointLights,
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
      ...sample(new Vector3(shots.x[index], shots.y[index], shots.z[index])),
    })),
  };
}
