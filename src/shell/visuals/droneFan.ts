import {
  Color,
  DynamicDrawUsage,
  InstancedMesh,
  MathUtils,
  Matrix4,
  MeshBasicMaterial,
  TorusGeometry,
  Vector3,
  type Scene,
} from 'three';
import { hazards } from '../../domain/combat/constants';
import type { Polarity } from '../../domain/combat/polarity';
import { volleyPolarity, volleyStep } from '../../simulation/barrage';
import type { GameEvent, World } from '../../simulation/worldRuntime';
import { createProjectileBatch, fanSpreadDistance } from './projectileRenderer';

type Trace = {
  polarity: Polarity;
  pierce: boolean;
  center: Vector3;
  surface: Vector3;
  direction: Vector3;
};
type Loading = { fan: number; color: Polarity; focus: number; charge: number };

// 훈련장 한 부채꼴의 다섯 발만 쓴다. 장전과 마지막 잔상에는 발광을 더하지 않는다.
export function createDroneFan(scene: Scene, world: World, batches: InstancedMesh[]) {
  const rounds = {
    white: createProjectileBatch(false, 3),
    black: createProjectileBatch(true, 3),
  };
  const intake = new InstancedMesh(
    new TorusGeometry(0.135, 0.018, 6, 32).rotateX(-Math.PI / 2),
    new MeshBasicMaterial(),
    3,
  );
  intake.frustumCulled = false;
  intake.instanceMatrix.setUsage(DynamicDrawUsage);
  scene.add(rounds.white, rounds.black, intake);
  batches.push(rounds.white, rounds.black, intake);
  const local = new Matrix4(),
    at = new Matrix4();

  function preview(pose: Matrix4, { fan, color, focus, charge }: Loading) {
    const span = MathUtils.lerp(1.12, 0.82, focus);
    for (let lane = -fan; lane <= fan; lane++) {
      const polarity = volleyPolarity(color, lane);
      const mesh = rounds[polarity];
      const a = lane * volleyStep;
      const outer = Math.abs(lane) === fan;
      const size = charge * (polarity === 'black' ? 0.18 : 0.125) * (outer ? 0.72 : 1);
      local.makeScale(size, size, size);
      // 외곽탄은 날개에 더 가깝게 붙여 세운 검과 겹치지 않게 한다.
      local.setPosition(
        span * Math.sin(a),
        outer ? 0.12 : 0.025,
        (outer ? 0.41 : 0.55) * Math.cos(a),
      );
      mesh.setMatrixAt(mesh.count++, at.multiplyMatrices(pose, local));
    }
    // 발사구의 잔광은 장전한 중앙탄 뒤로 물린다.
    const scale = 1 - 0.7 * charge;
    return at.multiplyMatrices(pose, local.makeScale(scale, scale, scale));
  }

  const origin = new Vector3();
  const v = new Vector3(),
    tip = new Vector3(),
    up = new Vector3(0, 1, 0),
    tint = new Color();
  const traces: Trace[] = [];
  let touched = -Infinity;
  function onEvent(event: GameEvent) {
    if (event.type === 'RESTART') {
      touched = -Infinity;
      traces.length = 0;
      return;
    }
    if (event.type === 'VOLLEY') {
      origin.set(event.x, hazards.playerHeight, event.z);
      return;
    }
    if (event.type !== 'ABSORB' && event.type !== 'PERFECT_ABSORB' && event.type !== 'PIERCE')
      return;
    if (!event.shot) return;
    if (touched !== event.tick) {
      touched = event.tick;
      traces.length = 0;
    }
    // 풀이 탄을 지우기 전에 입사 법선으로 닿을 때의 탄 중심과 진행축을 복원한다.
    const { x, y, z, polarity } = event.shot;
    const surface = new Vector3(
      world.x,
      world.ground + hazards.playerHeight,
      world.z,
    ).addScaledVector(v.set(x, y, z), hazards.playerRadius);
    const center = surface.clone().addScaledVector(v, hazards.projectileRadius);
    if (center.distanceTo(origin) > fanSpreadDistance) return;
    traces.push({
      polarity,
      pierce: event.type === 'PIERCE',
      center,
      surface,
      direction: center.clone().sub(origin).normalize(),
    });
  }

  function finish() {
    const age = world.tick - touched;
    const fade = 1 - age / 4;
    // 한 틱에 흡수와 관통이 겹치면 탄두가 사라진 자리에 각 경로만 짧게 남긴다.
    if (fade <= 0 || !traces.some((t) => t.pierce) || !traces.some((t) => !t.pierce)) return;
    for (const { polarity, pierce, center, surface, direction } of traces) {
      const mesh = rounds[polarity];
      if (pierce) {
        // 관통한 탄의 자취만 접점에서 몸 안쪽으로 잇는다. 등 뒤까지 연장하지 않는다.
        const depth = Math.max(0, v.subVectors(surface, center).dot(direction));
        tip.copy(surface).addScaledVector(direction, depth * (age === 0 ? 0.5 : 1));
        const half = tip.distanceTo(center) * fade * 0.5;
        local.lookAt(tip, center, up).scale(v.set(0.087 * fade, 0.087 * fade, half));
        local.setPosition(v.copy(tip).lerp(center, 0.5 * fade));
      } else {
        v.copy(center).addScaledVector(direction, 0.21);
        local.makeScale(fade, fade, fade).setPosition(v);
        intake.setColorAt(intake.count, tint.setHex(polarity === 'black' ? 0xff2255 : 0x32edff));
        intake.setMatrixAt(intake.count++, local);
        const size = 0.077 * fade;
        local.makeScale(size, size, size).setPosition(v);
      }
      mesh.setMatrixAt(mesh.count++, local);
    }
  }
  return { preview, onEvent, finish };
}
