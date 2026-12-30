import type { Cast } from '../visuals/lumen/entry';
import { hazards } from '../../domain/combat/constants';
import { inspectSky } from './inspectSky';
import {
  BoxGeometry,
  Color,
  InstancedMesh,
  Line3,
  Matrix4,
  Mesh,
  Light,
  PointLight,
  Raycaster,
  type Object3D,
  type Plane,
  Vector3,
  type Group,
  type PerspectiveCamera,
  type Scene,
} from 'three';
import type { World } from '../../simulation/worldRuntime';
import { floorAt } from '../visuals/bladeFloor';
import { bladeBase, bladeLength } from '../visuals/bladeTrail';
import type { WindSkin } from '../visuals/windrise/skin';
import { gripSpacing } from '../visuals/grip';

// 검과 코어가 화면에서 겹쳐도 코어가 앞에 있으면 보인다. 전조·표식은 제외하고
// 불투명한 기사 메시가 코어의 중앙과 반경 0.23m 원 위 8곳까지의 선을 막는지 센다.
function armorCover(root: Object3D, camera: PerspectiveCamera) {
  const parts: Mesh[] = [];
  root.traverseVisible((part) => {
    if (
      part instanceof Mesh &&
      !Array.isArray(part.material) &&
      part.material.depthWrite &&
      !part.material.transparent
    )
      parts.push(part);
  });
  const ray = new Raycaster();
  ray.ray.origin.setFromMatrixPosition(camera.matrixWorld);
  const point = new Vector3();
  return (transform: Matrix4) => {
    let hidden = 0,
      mantle = 0;
    for (let i = 0; i <= 8; i++) {
      const angle = (i * Math.PI) / 4;
      const radius = i === 0 ? 0 : 0.23;
      point.set(radius * Math.cos(angle), radius * Math.sin(angle), 0).applyMatrix4(transform);
      ray.ray.direction.subVectors(point, ray.ray.origin);
      ray.far = ray.ray.direction.length();
      ray.ray.direction.normalize();
      const first = ray.intersectObjects(parts, false)[0];
      if (!first) continue;
      hidden++;
      // 코어를 먼저 가린 부품 하나만 센다. 정상의 망토는 주름을 조형한 메시다.
      if (
        first.object.name === 'Mantle' ||
        (first.object instanceof Mesh && first.object.geometry.type === 'PlaneGeometry')
      )
        mantle++;
    }
    return { hidden, mantle };
  };
}

// 전경 잘라내기까지 반영해 검사와 카메라 사이에 놓인 설원 조형물을 찾는다.
// 세로 세 지점마다 중심과 어깨 폭 양쪽을 확인한다.
function snowCover(scene: Scene, camera: PerspectiveCamera, world: World) {
  if (!world.field?.snow) return null;
  const parts: Mesh[] = [];
  for (const root of scene.children) {
    if (!root.userData['snowStructure']) continue;
    root.traverseVisible((child) => {
      if (
        child instanceof Mesh &&
        !Array.isArray(child.material) &&
        child.material.visible &&
        child.material.opacity >= 0.7
      )
        parts.push(child);
    });
  }
  if (!parts.length) throw Error('설원 구조물 누락');
  const right = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
  const cast = new Raycaster();
  cast.ray.origin.copy(camera.position);
  cast.near = camera.near;
  const hidden = [];
  for (const height of [0.62, 1.22, 1.72]) {
    for (const side of [-1, 0, 1]) {
      cast.ray.direction
        .set(world.x, world.ground + height, world.z)
        .addScaledVector(right, side * 0.22)
        .sub(camera.position);
      cast.far = cast.ray.direction.length();
      cast.ray.direction.normalize();
      const hit = cast
        .intersectObjects(parts, false)
        .find(
          ({ object, point }) =>
            object instanceof Mesh &&
            !Array.isArray(object.material) &&
            !object.material.clippingPlanes?.some((p: Plane) => p.distanceToPoint(point) < 0),
        );
      if (hit && hit.object instanceof Mesh)
        hidden.push({
          height,
          side,
          geometry: hit.object.geometry.type as string,
          gap: cast.far - hit.distance,
        });
    }
  }
  return hidden;
}

// 수동 재생에서만, 실제 렌더 직후의 삼차원 위치와 바닥 투영을 CSS 픽셀로 대조한다.
export function inspectFrame(
  world: World,
  scene: Scene,
  camera: PerspectiveCamera,
  blade: Group,
  length: number,
  canvas: HTMLCanvasElement,
  windrise?: WindSkin['probe'],
) {
  const fitted = windrise?.();
  function screen(point: Vector3) {
    const p = point.project(camera);
    return {
      x: ((1 + p.x) * canvas.clientWidth) / 2,
      y: ((1 - p.y) * canvas.clientHeight) / 2,
      depth: p.z,
    };
  }

  function sample(position: Vector3, held = false) {
    const { x, y, z } = position;
    // 지형의 높이장만 쓰면 끊긴 발판의 빈자리에도 투영점이 잡힌다.
    const surface = held
      ? floorAt(world, x, z)
      : (world.field?.traversal.surface(world, { x, z }) ?? 0);
    const floor = Number.isFinite(surface) ? surface : null;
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
  const torso = blade.parent;
  const skeleton = torso?.parent;
  if (!torso || !skeleton) throw Error('검 기준 관절 누락');
  function joint(name: string, localY = 0, localZ = 0) {
    const node = skeleton?.getObjectByName(name);
    if (!node) throw Error('검사 관절 누락 ' + name);
    return new Vector3(0, localY, localZ).applyMatrix4(node.matrixWorld);
  }
  // 보행 목표와 구별해 화면에 그려진 장화·무릎과 그 아래 실제 발판을 읽는다.
  function leg(side: 'Right' | 'Left') {
    if (fitted) {
      const shoe = side === 'Left' ? fitted.left : fitted.right;
      return {
        hip: sample(shoe.hip),
        knee: sample(shoe.knee),
        ankle: sample(shoe.ankle),
        heel: sample(shoe.heel),
        toe: sample(shoe.toe),
      };
    }
    const boot = side + 'Boot';
    return {
      hip: sample(joint(side + 'Thigh')),
      knee: sample(joint(side + 'Shin')),
      ankle: sample(joint(boot)),
      heel: sample(joint(boot, -0.099, 0.079)),
      toe: sample(joint(boot, -0.099, -0.195)),
    };
  }
  // 손잡이 목표점과 실제 손목은 서로 다른 변환 계층에서 읽는다.
  const left = fitted?.wrist.left ?? joint('LeftForearm', -0.325);
  const right = fitted?.wrist.right ?? joint('RightForearm', -0.325);
  const trail = skeleton.getObjectByName('BladeTrail');
  if (!(trail instanceof Mesh)) throw Error('검 궤적 누락');
  const trailWorld = trail.matrixWorld;
  const edge = trail.geometry.getAttribute('position');
  const hip = skeleton.worldToLocal(fitted?.right.hip.clone() ?? joint('RightThigh'));
  function endpoint(offset: number) {
    return new Vector3().fromBufferAttribute(edge, edge.count - offset).applyMatrix4(trailWorld);
  }
  let lights = 0,
    pointLights = 0;
  const knightRoot =
    world.field?.layout.stageId === 1 && world.field.boss?.kind === 'eclipse'
      ? scene.getObjectByName('RulerTorso')?.parent
      : null;
  const cover = knightRoot?.visible ? armorCover(knightRoot, camera) : null;
  const cores = [];
  const transform = new Matrix4();
  for (const name of ['DroneCoreWhite', 'DroneCoreBlack']) {
    const core = scene.getObjectByName(name);
    if (!(core instanceof InstancedMesh) || !core.visible) continue;
    for (let i = 0; i < core.count; i++) {
      core.getMatrixAt(i, transform);
      transform.premultiply(core.matrixWorld);
      const aim = new Vector3(0, 0, 1).transformDirection(transform);
      const center = new Vector3().setFromMatrixPosition(transform);
      const depth = -center.clone().applyMatrix4(camera.matrixWorldInverse).z;
      const span = new Vector3().setFromMatrixColumn(transform, 0).length();
      const hit = cover?.(transform);
      cores.push({
        black: name === 'DroneCoreBlack',
        ...sample(center),
        covered: hit?.hidden ?? 0,
        mantle: hit?.mantle ?? 0,
        pixelsPerUnit:
          depth > 0
            ? (span * canvas.clientHeight * 0.5 * camera.projectionMatrix.elements[5]) / depth
            : 0,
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
  type Marker = ReturnType<typeof sample>;
  const bossParts: {
    core: Marker | null;
    visor: Marker | null;
    breast: Marker | null;
    sword: { base: Marker; handle: Marker; tip: Marker } | null;
  } = { core: null, visor: null, breast: null, sword: null };
  const rays: { start: Marker; end: Marker; radius: number }[] = [];
  const dodgeTrail: [number, number, number][] = [];
  const rift: { name: string; center: Marker }[] = [];
  const signals: { name: string; center: Marker; rim: Marker[] }[] = [];
  const lanes: {
    index: number;
    width: number;
    length: number;
    x: number;
    z: number;
    angle: number;
    edges: { edge: ReturnType<typeof screen>; outside: ReturnType<typeof screen> }[];
    marks: number;
  }[] = [];
  type FloodMarker = {
    center: ReturnType<typeof screen>;
    x: number;
    near: ReturnType<typeof screen>[];
  };
  const flood = {
    marks: [] as FloodMarker[],
    anchors: [] as FloodMarker[][],
    decks: [] as { left: boolean; y: number }[],
  };
  let torch = 0;
  scene.traverseVisible((object) => {
    if (object.name === 'FloodMark' && object instanceof InstancedMesh) {
      for (let i = 0; i < object.count; i++) {
        object.getMatrixAt(i, transform);
        const pos = new Vector3().setFromMatrixPosition(transform).applyMatrix4(object.matrixWorld);
        const { x, z } = pos;
        flood.marks.push({
          x,
          center: screen(pos),
          near: [-0.58, 0.58].map((d) => screen(new Vector3(x, 0.04, z + d))),
        });
      }
    }
    if (object.name.startsWith('FloodDeck'))
      flood.decks.push({ left: object.name.endsWith('left'), y: object.position.y });
    if (object.name === 'FloodAnchor') {
      const corners = [0, 1, 2, 3].map((i) =>
        new Vector3(Math.cos((i * Math.PI) / 2), Math.sin((i * Math.PI) / 2), 0).multiplyScalar(
          0.78,
        ),
      );
      flood.anchors.push(
        corners.flatMap((a, i) =>
          [0, 0.25, 0.5, 0.75].map((t) => {
            const point = a.clone().lerp(corners[(i + 1) % 4]!, t);
            const pos = point.clone().applyMatrix4(object.matrixWorld);
            return {
              x: pos.x,
              center: screen(pos),
              near: [0.58, 1.42].map((k) =>
                screen(point.clone().multiplyScalar(k).applyMatrix4(object.matrixWorld)),
              ),
            };
          }),
        ),
      );
    }
    if (object.name === 'MineTorch' && object instanceof PointLight) torch = object.distance;
    if (
      object.name.startsWith('MineLane') &&
      object instanceof Mesh &&
      object.geometry instanceof BoxGeometry
    ) {
      const { width, depth } = object.geometry.parameters;
      lanes.push({
        index: Number(object.name.slice(8)),
        width: width * object.scale.x,
        length: depth * object.scale.z,
        x: object.position.x,
        z: object.position.z,
        angle: -object.rotation.y,
        marks:
          object.children.find((child) => child.visible && child.type === 'Group')?.children
            .length ?? 0,
        // 바닥을 따라 양쪽 경계와 바로 바깥을 투영한다. 활성 시점에는 띠가 솟는다.
        edges: [-1, 1].flatMap((side) =>
          Array.from({ length: 64 }, (_, i) => {
            const z = depth * ((i + 0.5) / 64 - 0.5);
            const project = (x: number) =>
              screen(new Vector3(x * side, 0.012, z).applyMatrix4(object.matrixWorld));
            return { edge: project(width / 2 - 0.025), outside: project(width / 2 + 0.32) };
          }),
        ),
      });
    }
    const matrix = object.matrixWorld;
    if (object.name === 'DodgeTrail' && object instanceof Mesh) {
      // 남은 버퍼를 제외하고 이번에 그린 띠의 양쪽 가장자리만 읽는다.
      const path = object.geometry.getAttribute('position');
      const rows = 1 + object.geometry.drawRange.count / 6;
      for (let i = 0; i < rows * 2; i++)
        dodgeTrail.push(new Vector3().fromBufferAttribute(path, i).applyMatrix4(matrix).toArray());
    }
    if (object.name.startsWith('Rift'))
      rift.push({
        name: object.name.slice(4),
        center: sample(new Vector3().setFromMatrixPosition(matrix)),
      });
    if (object.name === 'KeeperCore')
      bossParts.core = sample(new Vector3().setFromMatrixPosition(matrix));
    if (object.name === 'RulerTorso') {
      bossParts.visor = sample(new Vector3(0, 0.998, 0.377).applyMatrix4(matrix));
      bossParts.breast = sample(new Vector3(0, 0.45, 0.381).applyMatrix4(matrix));
    }
    if (object.name === 'RulerSword') {
      bossParts.sword = {
        handle: sample(new Vector3().setFromMatrixPosition(matrix)),
        base: sample(new Vector3(0, 0.33, 0).applyMatrix4(matrix)),
        tip: sample(new Vector3(0, 2.43, 0).applyMatrix4(matrix)),
      };
    }
    if (object.name === 'WindriseBeam') {
      const cast = object.userData['cast'] as Cast;
      rays.push({
        start: sample(cast.start.clone()),
        end: sample(cast.end.clone()),
        radius: cast.warning ? 0.05 : hazards.beamRadius,
      });
    }
    if (object.name === 'BeamTube') {
      rays.push({
        start: sample(new Vector3(0, -0.5, 0).applyMatrix4(matrix)),
        end: sample(new Vector3(0, 0.5, 0).applyMatrix4(matrix)),
        radius: new Vector3().setFromMatrixColumn(matrix, 0).length(),
      });
    }
    if (object.name === 'ChargeSignal' || object.name === 'ChargeCountdown') {
      const radius = object.name === 'ChargeSignal' ? 1 : 0.84;
      const rim = Array.from({ length: 56 }, (_, i) => {
        const theta = (i * Math.PI * 2) / 56;
        return sample(
          new Vector3(Math.cos(theta) * radius, Math.sin(theta) * radius, 0).applyMatrix4(matrix),
        );
      });
      signals.push({
        name: object.name,
        center: sample(new Vector3().setFromMatrixPosition(matrix)),
        rim,
      });
    }
    if (object instanceof Light) lights++;
    if (object instanceof PointLight) pointLights++;
  });
  // 실제 접촉 메시의 중심 분산과 반경을 읽는다. 여러 적중이 겹치면 분산은 합친 값이다.
  const impact = scene.getObjectByName('ImpactFragments');
  const sweep = scene.getObjectByName('SlashSweep');
  const cut = scene.getObjectByName('LockedCut');
  // 접점에 남긴 선의 양 끝과 보정된 날 사이의 실제 거리를 읽는다.
  let lockedCut = null;
  if (cut?.visible) {
    const start = new Vector3(0, -1, 0).applyMatrix4(cut.matrixWorld);
    const end = new Vector3(0, 1, 0).applyMatrix4(cut.matrixWorld);
    const edge = new Line3(
      new Vector3(0, bladeBase, 0).applyMatrix4(blade.matrixWorld),
      new Vector3(0, bladeBase + bladeLength * length, 0).applyMatrix4(blade.matrixWorld),
    );
    const gap = start.distanceTo(edge.closestPointToPoint(start, true, new Vector3()));
    const centerGap = end.distanceTo(edge.closestPointToPoint(end, true, new Vector3()));
    lockedCut = { start: start.toArray(), end: end.toArray(), gap, centerGap };
  }
  const homing = scene.getObjectByName('HomingStreaks');
  const sparks = [];
  if (impact instanceof InstancedMesh && impact.visible) {
    const color = new Color();
    for (let i = 0; i < impact.count; i++) {
      impact.getMatrixAt(i, transform);
      impact.getColorAt(i, color);
      transform.premultiply(impact.matrixWorld);
      const tip = new Vector3().setFromMatrixColumn(transform, 1);
      const middle = new Vector3().setFromMatrixPosition(transform);
      sparks.push({
        point: middle.toArray(),
        length: tip.length(),
        red: color.r > color.g * 1.4,
        blue: color.b > color.r * 1.4,
      });
    }
  }
  const shots = world.barrage.shots;
  // 카메라와 평행한 원판이 차지하는 반경을 CSS 픽셀로 구한다.
  function shotRadius(index: number) {
    const p = new Vector3(shots.x[index], shots.y[index], shots.z[index]);
    const depth = -p.applyMatrix4(camera.matrixWorldInverse).z;
    return depth > 0
      ? (shots.radius[index]! * camera.projectionMatrix.elements[5] * canvas.clientHeight) /
          (2 * depth)
      : 0;
  }
  // 귀환 방향은 이동 직전의 실제 삼각형에서 읽고 탄속과 따로 대조한다.
  const arrows = scene.getObjectByName('ReturnArrows');
  const returns = [];
  if (arrows instanceof Mesh && arrows.visible) {
    const positions = arrows.geometry.getAttribute('position');
    for (let i = 0; i < arrows.geometry.drawRange.count; i += 3) {
      const vertex = (j: number) =>
        sample(
          new Vector3().fromBufferAttribute(positions, i + j).applyMatrix4(arrows.matrixWorld),
        );
      returns.push({ tip: vertex(0), left: vertex(1), right: vertex(2) });
    }
  }
  return {
    snowCover: snowCover(scene, camera, world),
    // 설원 종루에 새긴 문양의 기준점. 해제 상태는 이 투영점의 실제 화면에서 읽는다.
    snowMarks: world.field?.snow
      ? [-3.1, 0, 3.1].map((x) => screen(new Vector3(x, 4.25, -76)))
      : [],
    mine:
      world.field?.layout.stageId === 3
        ? {
            lanes,
            torch,
            ambient: scene.environmentIntensity,
            release: world.field.lastRelease,
            absorb: world.field.lastAbsorb,
            cracks: world.field.eclipse.active ? world.field.eclipse.fissures : [],
          }
        : null,
    returns,
    tick: world.tick,
    foot: sample(new Vector3(world.x, world.ground, world.z)).center,
    sparks,
    sweep: !!sweep?.visible,
    lockedCut,
    homing: homing instanceof InstancedMesh && homing.visible ? homing.count : 0,
    lights,
    pointLights,
    cores,
    lenses,
    keeper: bossParts.core,
    knight:
      bossParts.visor && bossParts.breast && bossParts.sword
        ? { visor: bossParts.visor, breast: bossParts.breast, ...bossParts.sword }
        : null,
    rays,
    signals,
    flood,
    rift,
    // 수평으로 정면을 볼 때의 소실점이다. 실제 산줄기 위치는 같은 화면의 밝기 경계로 따로 본다.
    horizon: world.field?.rift
      ? sample(
          camera
            .getWorldDirection(new Vector3())
            .setY(0)
            .normalize()
            .multiplyScalar(300)
            .add(camera.position),
        ).center
      : null,
    sky: inspectSky(world, scene, camera, canvas),
    view: {
      eye: camera.position.toArray(),
      feet: sample(new Vector3(world.x, world.ground, world.z)).center,
      crown: sample(new Vector3(world.x, world.ground + 1.84, world.z)).center,
    },
    beams: world.barrage.beams
      .filter((beam) => beam.active)
      .map(({ x, z, blocked, color, firesAt, stopsAt }) => ({
        x,
        z,
        blocked,
        color,
        firesAt,
        stopsAt,
      })),
    legs: { left: leg('Left'), right: leg('Right') },
    dodgeTrail,
    blade: {
      // 공중 공격도 ATTACK_START에는 1격으로 기록된다. 이번 틱 실제 첫 접점만 노출한다.
      aerial: world.fighter.action.kind === 'ATTACK' && world.fighter.action.aerial,
      impact:
        world.fighter.strike?.tick === world.tick
          ? sample(
              new Vector3(world.fighter.strike.x, world.fighter.strike.y, world.fighter.strike.z),
            )
          : null,
      wrist: { left: left.toArray(), right: right.toArray() },
      trail: trail.visible ? { base: endpoint(2).toArray(), tip: endpoint(1).toArray() } : null,
      torso: {
        yaw: torso.rotation.y,
        pitch: torso.rotation.x,
        height: torso.position.y,
        hipZ: hip.z,
      },
      white: world.fighter.polarity === 'white',
      left: grip(fitted ? -gripSpacing / 2 : -gripSpacing),
      right: grip(fitted ? gripSpacing / 2 : 0),
      base: grip(bladeBase),
      length,
      sample: grip(bladeBase + bladeLength * length * 0.7),
      tip: grip(bladeBase + bladeLength * length),
      fullTip: grip(bladeBase + bladeLength),
    },
    shots: Array.from({ length: shots.count }, (_, index) => ({
      index,
      black: !!shots.black[index],
      tide: shots.tide[index]!,
      pause: shots.pause[index]!,
      radius: shots.radius[index],
      pixels: shotRadius(index),
      previous: { x: shots.prevX[index]!, y: shots.prevY[index]!, z: shots.prevZ[index]! },
      velocity: { x: shots.vx[index]!, y: shots.vy[index]!, z: shots.vz[index]! },
      ...sample(new Vector3(shots.x[index], shots.y[index], shots.z[index])),
    })),
  };
}
