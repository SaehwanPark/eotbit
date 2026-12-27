import { weather } from '../grain';
import { keeperSigns } from './keeper';
import { emitLight } from '../../engine/bloom';
import {
  CylinderGeometry,
  ConeGeometry,
  BoxGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Matrix4,
  Object3D,
  RingGeometry,
  Shape,
  TorusGeometry,
  type Scene,
} from 'three';
import { hazards } from '../../../domain/combat/constants';
import { HZ } from '../../../simulation/fixedLoop';
import type { World } from '../../../simulation/worldRuntime';
import { Facets } from '../facets';

const tau = 2 * Math.PI;
type Outline = readonly (readonly [number, number])[];

// 각 조각의 앞면을 따로 깎아 금이 간 틈 사이로 중심광이 드러난다.
function cutStone(bevelThickness: number, fluted = false) {
  const rock = new Facets(fluted);
  const shape = new Object3D();
  function plate(points: Outline, depth: number, z: number, color: number) {
    const path = new Shape();
    points.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
    path.closePath();
    const geo = new ExtrudeGeometry(path, {
      depth,
      bevelEnabled: true,
      bevelSegments: fluted ? 4 : 1,
      bevelSize: fluted ? Math.min(0.05, depth * 0.3) : 0.045,
      bevelThickness,
    });
    shape.position.z = z - depth;
    shape.updateMatrix();
    rock.stamp(geo, shape.matrix, color);
    geo.dispose();
  }
  return { rock, shape, plate };
}

function slabs(horned: boolean) {
  const { rock, shape, plate } = cutStone(0.065, horned);
  for (const side of [-1, 1]) {
    shape.scale.x = side;
    plate(
      [
        [0.13, 0.99],
        [0.46, 0.78],
        [0.88, 1.03],
        [0.69, 2.64],
        [0.22, 2.9],
        [0.15, 2.78],
      ],
      0.77,
      0.37,
      0x596e75,
    );
    plate(
      [
        [0.24, 1.2],
        [0.55, 1.11],
        [0.51, 1.75],
        [0.31, 2.56],
      ],
      0.2,
      0.46,
      0x435a64,
    );
    plate(
      [
        [0.43, 0.72],
        [0.82, 0.14],
        [1.43, 0.14],
        [1.26, 0.74],
        [0.93, 0.91],
      ],
      0.95,
      0.46,
      0x78919a,
    );
    plate(
      [
        [1, 1.11],
        [1.24, 0.94],
        [1.2, 1.46],
        [0.85, 2.28],
      ],
      0.51,
      0.28,
      0x435d68,
    );
    plate(
      [
        [0.16, -0.94],
        [0.67, -0.65],
        [0.93, -1],
        [0.76, -1.44],
        [0.24, -1.83],
      ],
      0.75,
      0.33,
      0x58717b,
    );
    plate(
      [
        [0.76, -0.54],
        [0.9, -0.13],
        [1.38, -0.13],
        [1.22, -0.8],
      ],
      0.79,
      0.38,
      0x799098,
    );
    if (horned) {
      // 옆판의 아래턱은 어둡게 마감하고 앞판은 위로 갈수록 좁아진다.
      // 발사구 눈금과 뿔이 모이는 자리는 비워 둔다.
      plate(
        [
          [0.84, 0.24],
          [1.43, 0.18],
          [1.3, 0.81],
          [1.04, 0.98],
          [0.69, 0.67],
        ],
        0.34,
        0.53,
        0x273139,
      );
      plate(
        [
          [0.88, 0.34],
          [1.37, 0.28],
          [1.24, 0.72],
          [0.99, 0.87],
          [0.78, 0.63],
        ],
        0.21,
        0.67,
        0xa7a4a1,
      );
      plate(
        [
          [1.26, 0.34],
          [1.36, 0.32],
          [1.23, 0.71],
          [1.09, 0.79],
        ],
        0.09,
        0.71,
        0xdac49d,
      );
      plate(
        [
          [0.81, -0.26],
          [1.42, -0.21],
          [1.24, -0.89],
          [0.9, -1.03],
          [0.67, -0.71],
        ],
        0.34,
        0.48,
        0x273139,
      );
      plate(
        [
          [0.88, -0.32],
          [1.32, -0.28],
          [1.17, -0.81],
          [0.92, -0.91],
          [0.77, -0.68],
        ],
        0.19,
        0.6,
        0x939da0,
      );
      plate(
        [
          [0.23, -1.03],
          [0.62, -0.82],
          [0.84, -1.1],
          [0.64, -1.48],
          [0.31, -1.72],
        ],
        0.23,
        0.47,
        0x798994,
      );
      plate(
        [
          [0.33, -1.22],
          [0.69, -1.02],
          [0.61, -1.35],
          [0.38, -1.56],
        ],
        0.1,
        0.52,
        0x4b5b60,
      );
      plate(
        [
          [0.92, 1.08],
          [1.18, 0.98],
          [1.14, 1.42],
          [0.83, 2.19],
        ],
        0.18,
        0.41,
        0xc2ac88,
      );
    }
  }
  const body = rock.mesh();
  if (horned) {
    body.material.metalness = 0.16;
    body.material.roughness = 0.57;
    weather(body.material, 'dressed');
  }
  body.castShadow = true;
  return body;
}

// 바람마루의 두 덮개는 각자 움직인다. 몸통과 같은 방식으로 돌의 앞면과 안쪽 단을 한 번에 깎는다.
function cover(side: number) {
  const { rock, shape, plate } = cutStone(0.055);
  shape.scale.x = side;
  plate(
    [
      [0.2, -1.02],
      [0.72, -0.9],
      [1.48, -0.38],
      [1.39, 0.42],
      [1.2, 1.32],
      [0.78, 2.64],
      [0.3, 2.88],
      [0.18, 2.12],
      [0.34, 1.22],
    ],
    0.52,
    0.2,
    0x536b73,
  );
  plate(
    [
      [0.18, 0.16],
      [0.48, 0.34],
      [0.62, 1.2],
      [0.34, 2.1],
      [0.22, 1.5],
    ],
    0.58,
    0.25,
    0x2f454d,
  );
  const mesh = rock.mesh();
  mesh.castShadow = true;
  return mesh;
}

function debris() {
  const parts = new Facets();
  const stone = new IcosahedronGeometry(1);
  const pose = new Object3D();
  for (let i = 0; i < 12; i++) {
    const a = (tau * i) / 12;
    const size = i % 3 === 0 ? 0.47 : 0.24;
    pose.position.set(2.05 * Math.sin(a), 1.87 * Math.cos(a) + 0.13, 0.2 * Math.sin(3 * a));
    pose.scale.set(size * 0.64, size * 1.22, size);
    pose.rotation.set(a * 3, 0.24, a + 0.6);
    pose.updateMatrix();
    parts.stamp(stone, pose.matrix, i % 2 ? 0x547082 : 0x6a838a);
  }
  return parts.mesh();
}

function tracery() {
  const lines = new Facets();
  const bar = new BoxGeometry();
  const pose = new Object3D();
  for (const side of [-1, 1]) {
    pose.position.set(0.088 * side, 0.43, 0);
    pose.scale.set(0.06, 3.74, 0.14);
    pose.updateMatrix();
    lines.stamp(bar, pose.matrix, 0xffffff);
    pose.position.set(side, 0, 0.26);
    pose.scale.set(0.94, 0.058, 0.09);
    pose.updateMatrix();
    lines.stamp(bar, pose.matrix, 0xffffff);
  }
  const arc = new TorusGeometry(0.79, 0.044, 6, 14, Math.PI / 2 - 0.22);
  for (let i = 0; i < 4; i++) {
    pose.position.set(0, 0, 0.48);
    pose.rotation.z = (i * Math.PI) / 2 + 0.11;
    pose.scale.setScalar(1);
    pose.updateMatrix();
    lines.stamp(arc, pose.matrix, 0xffffff);
  }
  for (let i = 0; i < 52; i++) {
    const a = (tau * i) / 52;
    pose.position.set(0.575 * Math.cos(a), 0.575 * Math.sin(a), 0.51);
    pose.scale.set(i % 4 === 0 ? 0.14 : 0.062, 0.024, 0.03);
    pose.rotation.z = a;
    pose.updateMatrix();
    lines.stamp(bar, pose.matrix, 0xffffff);
  }
  return lines.mesh().geometry;
}

function orbit() {
  const segments = new Facets();
  const pose = new Object3D();
  const box = new BoxGeometry();
  const ring = new RingGeometry(2.89, 2.91, 96);
  segments.stamp(ring, new Matrix4().makeRotationX(Math.PI / 2), 0xffffff);
  for (let i = 0; i < 72; i++) {
    const a = (tau * i) / 72;
    const radius = i % 2 === 0 ? 2.98 : 3.04;
    pose.position.set(Math.sin(a) * radius, 0, Math.cos(a) * radius);
    pose.rotation.set(0, a, 0.31 * ((i % 3) - 1));
    pose.scale.set(0.049, i % 4 === 0 ? 0.29 : 0.105, 0.078);
    pose.updateMatrix();
    segments.stamp(box, pose.matrix, 0xffffff);
  }
  return segments.mesh().geometry;
}

function createHorns(root: Group, glow: MeshBasicMaterial) {
  const geometry = new ConeGeometry(0.45, 2.55, 6);
  // 밑동의 검은 소켓과 닳은 청동 테도 뿔 자체의 축으로 돌아간다.
  const collar = new CylinderGeometry(0.43, 0.49, 0.24, 12);
  const trim = new CylinderGeometry(0.435, 0.451, 0.055, 12);
  const socket = weather(
    new MeshStandardMaterial({ color: 0x503b33, metalness: 0.32, roughness: 0.48 }),
    'iron',
  );
  const bronze = weather(
    new MeshStandardMaterial({ color: 0xe4aa67, metalness: 0.53, roughness: 0.32 }),
    'brass',
  );
  const horns = [-1, 1].map((side) => {
    const horn = new Mesh(geometry, glow);
    const base = new Mesh(collar, socket),
      band = new Mesh(trim, bronze);
    base.position.y = -1.185;
    band.position.y = -1.072;
    horn.add(base, band);
    root.add(horn);
    return { side, horn };
  });
  const warningTicks = Math.round(hazards.beamWarning * HZ);
  return (world: World) => {
    const beam = world.barrage.beams[0]!;
    const remaining = beam.firesAt - world.tick;
    const aiming =
      world.field!.monolith.active && beam.active && beam.color === 'white' && remaining > 0;
    const progress = aiming ? 1 - remaining / warningTicks : 0;
    // 가까이서 뿔 끝이 잘려도 밑동이 코어를 향해 내려온다. 발사와 동시에 벌어진다.
    const draw = progress * progress;
    for (const { side, horn } of horns) {
      horn.position.set(side * (1.25 - 0.56 * draw), 2.48 - 0.28 * draw, 0.66);
      horn.rotation.z = -side * (0.73 - 0.6 * draw);
    }
  };
}

export function createMonolith(scene: Scene, world: World) {
  const boss = world.field!.monolith;
  const first = world.field!.layout.stageId === 1;
  const root = new Group();
  const signs = keeperSigns(scene, root, world);
  const horned = world.field!.layout.stageId === 3;
  const body = slabs(horned),
    fragments = debris();
  const covers = first ? ([cover(-1), cover(1)] as const) : null;
  const glow = new MeshBasicMaterial({ side: DoubleSide });
  const inlay = new Mesh(tracery(), glow);
  const runes = new Mesh(
    orbit(),
    new MeshBasicMaterial({
      side: DoubleSide,
      forceSinglePass: true,
      transparent: true,
      opacity: 0.57,
      depthWrite: false,
    }),
  );
  const core = new Mesh(new IcosahedronGeometry(0.41, 1), new MeshBasicMaterial());
  if (import.meta.env?.DEV) core.name = 'KeeperCore';
  core.position.z = first ? 0 : 0.49;
  const rim = new Mesh(new TorusGeometry(0.46, 0.061, 6, 40), glow);
  rim.position.z = first ? 0 : 0.48;
  const horns = horned ? createHorns(root, glow) : null;
  if (horns) body.material.color.setHex(0xffa261);
  const wings = new Group();
  if (world.field!.shortcut.sky) {
    for (const side of [-1, 1])
      for (let i = 0; i < (side === 1 ? 3 : 7); i++) {
        const feather = new Mesh(new ConeGeometry(0.47, 4.32 - 0.25 * i, 5), glow);
        feather.position.set(side * (1.85 + 0.43 * i), 1.3 - 0.23 * i, -0.64);
        feather.rotation.z = -side * (0.58 + 0.14 * i);
        wings.add(feather);
      }
    root.add(wings);
  }
  if (world.field!.clockwork) {
    body.material.color.setHex(0xc59144);
    for (const s of [-1, 1]) {
      const lance = new Mesh(new CylinderGeometry(0.073, 0.13, 5.2, 6), glow);
      lance.position.set(1.82 * s, 0.5, 0.2);
      lance.rotation.z = -s * 0.29;
      root.add(lance);
    }
  }
  if (world.field!.snow) {
    const bell = new Mesh(
      new CylinderGeometry(0.92, 1.84, 2.04, 12, 1, true),
      body.material.clone(),
    );
    bell.material.color.setHex(0xcd9949);
    bell.material.vertexColors = false;
    bell.position.z = -0.35;
    bell.position.y = 0.86;
    const ring = new Mesh(new TorusGeometry(1.88, 0.11, 7, 32), glow);
    ring.rotation.x = Math.PI * 0.5;
    ring.position.set(0, -0.19, -0.35);
    root.add(bell, ring);
    core.position.z = 1.56;
    rim.position.z = 1.55;
  }
  root.add(body, fragments, inlay, runes, core, rim);
  if (covers) {
    // 52개 눈금은 발사점 바로 앞에 두고, 파편은 안쪽 돌격 고리 뒤로 물린다.
    inlay.position.z = -0.5;
    fragments.position.z = -0.75;
    root.add(...covers);
  }
  emitLight(core, inlay, rim);
  scene.add(root);
  return () => {
    const tick = world.tick;
    signs?.();
    wings.scale.y = boss.gustWarning ? 1.35 : 1 + 0.07 * Math.sin(world.tick * 0.08);
    wings.rotation.x = boss.gustWarning ? -0.5 : 0.25;
    const dormant = !boss.active;
    root.visible = !world.campaign!.data.bosses.monolith && Math.abs(world.z - boss.z) < 88;
    if (world.field!.snow && (world.campaign!.data.seals?.length ?? 0) < 2) root.visible = false;
    if (!root.visible) return;
    horns?.(world);
    const stunned = tick < boss.groggyUntil;
    const t = tick / 60;
    const dark = boss.polarity === 'black';
    const hit = Math.max(0, 1 - (tick - boss.lastHit) / 12);
    const tilt = stunned ? 0.49 : 0;
    root.rotation.set(tilt + hit * 0.16, Math.atan2(world.x - boss.x, world.z - boss.z), 0, 'YXZ');
    const beam = covers ? world.barrage.beams[0] : undefined;
    // 맞아 흔들릴 때에도 발사 중인 코어는 실제 광선에서 벗어나지 않는다.
    if (beam?.active) root.position.set(beam.x, boss.heightAt(tick), beam.z);
    else
      root.position.set(
        boss.x + boss.forceX * hit * 0.4,
        boss.heightAt(tick) + Math.sin(t * 2.5) * 0.048,
        boss.z + boss.forceZ * hit * 0.4,
      );
    if (covers) {
      // 발사와 동시에 여섯 틱에 걸쳐 열고, 빔이 끝나도 돌진이 이어지는 동안은 열린다.
      // 취소된 빔의 예약 시각이나 같은 틱의 이전 렌더에 영향을 받지 않는다.
      const charging = boss.charge !== 'idle';
      const fire = beam?.active
        ? (tick - beam.firesAt + 1) / 6
        : beam && charging && tick >= beam.stopsAt
          ? 1 - (tick - beam.stopsAt) / 6
          : 0;
      const rush = charging ? (tick - boss.warningAt) / Math.max(1, boss.warningLength) : 0;
      const opening = dormant ? 0 : 0.42 * Math.min(1, Math.max(0, fire, rush));
      body.position.z = -0.82 - opening;
      const [left, right] = covers;
      left.visible = right.visible = !dormant;
      left.position.x = -opening * 0.84;
      right.position.x = opening * 0.84;
      left.position.z = right.position.z = -0.9 - opening * 0.72;
    }
    root.scale.setScalar(stunned ? 0.68 : 1);
    fragments.rotation.z = 0.13 * Math.sin(t * 0.96);
    fragments.scale.setScalar(1 + 0.05 * Math.sin(t * 2));
    body.material.emissive.setHex(0x99c9e0).multiplyScalar(hit);
    runes.visible = !stunned && !dormant && boss.charge === 'idle';
    runes.rotation.y = t * 0.54;
    runes.position.y = Math.sin(t * 1.5) * 0.22;
    glow.color.setHex(dormant ? 0x729098 : dark ? 0xff327b : 0x8ffbff);
    runes.material.color.copy(glow.color);
    core.material.color.setHex(dormant ? 0x142533 : dark ? 0x100d21 : 0xffffff);
    core.scale.setScalar(0.92 + 0.075 * Math.sin(t * 6));
  };
}
