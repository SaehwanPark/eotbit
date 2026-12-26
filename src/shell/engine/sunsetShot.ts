import { MathUtils, type Object3D, type PerspectiveCamera } from 'three';
import { nightDistance, sunsetTicks } from '../../domain/progression/story';
import { freeView, VERTICAL_FOV } from '../../simulation/cameraFrame';
import type { World } from '../../simulation/worldRuntime';

// 백야의 격파 이벤트는 표적이 풀리기 전에 발생한다. 마지막 전투 시점을 한 번만 기억하면
// 여러 틱을 건너뛰어 그려도 같은 시선에서 해를 따라가기 시작한다.
export function sunsetShot(world: World) {
  const { x, y, z, focusX, focusY, focusZ, fov } = world.view;
  const azimuth = Math.atan2(x - focusX, z - focusZ);
  const pitch = Math.atan2(focusY - y, Math.hypot(x - focusX, z - focusZ));
  const arena = world.field!.eclipse.arena;
  const { radius, height, offset, lead, tilt } = freeView;
  const homeY = arena.elevation + height + radius * Math.sin(tilt);
  const homeZ = arena.z + nightDistance - lead + radius * Math.cos(tilt);

  const pullback = sunsetTicks - 68;
  const edge = Math.min(world.z - arena.z + 2, nightDistance - 3);
  return (camera: PerspectiveCamera, actor: Object3D, age: number) => {
    const start = MathUtils.smoothstep(age, 0, 78);
    const end = MathUtils.smoothstep(age, pullback, sunsetTicks);
    const blend = (a: number, b: number, c: number) =>
      MathUtils.lerp(MathUtils.lerp(a, b, start), c, end);
    // 손이 올라올 때 검사를 프레임 아래로 보낸다. 카메라가 물러나기 직전에
    // 모델만 다음 입장 위치에 두어 전투를 시작할 때 발이 튀지 않게 한다.
    const approach = MathUtils.smoothstep(age, 160, pullback - 10);
    const track = 18 - age * 0.023;
    const travel = MathUtils.lerp(track, edge, approach);
    if (age >= pullback) {
      actor.position.set(arena.x, arena.elevation, arena.z + nightDistance);
      actor.rotation.y = 0;
    }
    camera.position.set(
      blend(x, arena.x + 2, arena.x + offset),
      blend(y, arena.elevation + 3.7 + approach * 1.1, homeY),
      blend(z, arena.z + travel, homeZ),
    );
    // 시야를 수평으로 유지하고 방위각은 짧은 쪽으로 돈다.
    const yaw = Math.atan2(2, travel + 46);
    const turn = Math.atan2(Math.sin(yaw - azimuth), Math.cos(yaw - azimuth));
    const rise = Math.atan2(3.3, Math.hypot(2, track + 46));
    camera.rotation.set(
      blend(pitch, rise, -tilt),
      (yaw - turn * (1 - start)) * (1 - end),
      0,
      'YXZ',
    );
    const angle = MathUtils.lerp(fov, VERTICAL_FOV, start);
    if (angle !== camera.fov) {
      camera.fov = angle;
      camera.updateProjectionMatrix();
    }
  };
}
