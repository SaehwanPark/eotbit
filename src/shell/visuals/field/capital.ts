import {
  BoxGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  RingGeometry,
  TorusGeometry,
  type Scene,
  type Plane,
} from 'three';
import { gradient } from '../../../domain/world/rift';
import { clockAngle, dryAngle, gear, type Side } from '../../../domain/world/capital';
import { mulberry32 } from '../../../domain/shared/prng';
import type { World } from '../../../simulation/worldRuntime';
import { Masonry } from './masonry';

const gilded = 0xe8af57,
  slate = 0x364655;
function skyline(scene: Scene, foreground: Plane) {
  const city = new Masonry(),
    water = new Masonry(),
    random = mulberry32(876);
  const copper = new CylinderGeometry(0.38, 1, 1, 8),
    roof = new CylinderGeometry(0.21, 1, 1, 4);
  for (let i = 0; i < 150; i++) {
    const side = i % 2 === 0 ? -1 : 1,
      z = random() * 554 - 508;
    const x =
      side *
      (((z < -260 && z > -350) || (z < -49 && z > -144 && side > 0) ? 74 : 34) + random() * 47);
    if (side < 0 && (Math.abs(x + 85) < 10 || z > -10 || Math.abs(z + 246) < 10)) continue;
    const h = random() ** 3 * 17 + random() * 4 - 1,
      w = random() * 4 + 3.9;
    city.block(x, h / 2 - 7, z, w, 14 + h, w, slate);
    city.block(x, h, z, w + 1.8, 0.56, w + 1.8, gilded);
    city.block(
      x,
      h + 1.5,
      z,
      w * 0.97,
      3,
      w * 0.97,
      i % 4 === 1 ? 0xc38c48 : 0x805d39,
      0,
      Math.PI / 4,
      roof,
    );
    if (i % 17 === 0) {
      city.block(x, h + 0.34, z, w + 1.9, 0.08, w + 1.9, 0x2b5067, 0, Math.PI / 4, roof);
      city.block(x, h + 0.43, z, w + 1.55, 0.055, w + 1.55, 0xd6a04c, 0, Math.PI / 4, roof);
    }
    city.block(x, h + 3.2, z, 0.16, 1.8, 0.16, gilded);
    for (let r = 0; r < 3; r++)
      city.block(x - side * (w / 2), h - 1.8, z + (r - 1) * 1.26, 0.25, 1.3, 0.43, 0x18202c);
  }
  for (let i = 0; i < 700; i++) {
    water.block(
      random() * 230 - 115,
      -1.71,
      random() * 605 - 535,
      1 + random() * 7,
      0.015,
      0.1 + random() * 0.12,
      i % 3 ? 0x55929c : 0x9c9983,
    );
    if (i % 9 === 0)
      water.block(
        ((i * 37) % 230) - 115,
        -1.695,
        ((i * 83) % 605) - 535,
        1.35 + (i % 4) * 0.38,
        0.012,
        0.055,
        0xc19152,
      );
  }
  const spireX = 18,
    spireZ = -245;
  city.block(spireX, 6, spireZ, 9, 34, 10, 0x453f37);
  for (const height of [1, 7, 14, 22]) {
    city.block(spireX, height, spireZ, 10.6, 0.7, 11.6, gilded);
    city.block(spireX, height - 0.42, spireZ, 10.05, 0.1, 11.05, 0x25475f);
    city.block(spireX, height + 0.4, spireZ, 10.1, 0.07, 11.1, 0xd8a24d);
    for (const side of [-1, 1])
      city.block(spireX + side * 4, height + 3.5, spireZ + 5, 0.75, 7, 1, 0x836234);
  }
  city.block(spireX, 26, spireZ, 7, 7.4, 7, 0xc58632, 0, Math.PI / 4, copper);
  city.block(spireX, 18, spireZ + 5.35, 7.25, 7.25, 0.12, 0x132b40);
  city.block(spireX, 32, spireZ, 0.39, 9, 0.39, gilded);
  const clock = new Mesh(
    new TorusGeometry(3.25, 0.25, 7, 48),
    new MeshBasicMaterial({ color: gilded }),
  );
  clock.position.set(spireX, 18, spireZ + 5.5);
  city.block(spireX, 19, spireZ + 5.6, 0.24, 3, 0.2, 0xffdfa1, 0.27);
  city.block(spireX + 1, 18, spireZ + 5.6, 2.2, 0.27, 0.2, 0xffdfa1, -0.18);
  const surface = new Mesh(
    new PlaneGeometry(605, 1000),
    new MeshStandardMaterial({ color: 0x103543, roughness: 0.37, metalness: 0.27 }),
  );
  surface.rotation.x = -Math.PI / 2;
  surface.position.set(0, -1.73, -218);
  const walls = city.mesh();
  walls.material.clippingPlanes = [foreground];
  scene.add(walls, surface, water.mesh(), clock);
}

// 5장의 눈금은 앞뒤로 바닥이 보이도록 낮추고 7장 경사면의 폭과 단차는 유지한다.
function scaleMarks(narrow: boolean) {
  const marks = new InstancedMesh(
    new BoxGeometry(narrow ? 0.34 : 0.42, narrow ? 0.02 : 0.08, narrow ? 0.4 : 0.61),
    new MeshBasicMaterial({ color: 0xffd169 }),
    6,
  );
  const pose = new Matrix4();
  for (let i = 0; i < marks.count; i++)
    marks.setMatrixAt(i, pose.makeTranslation((i - 2.5) * 0.55, 0, 0));
  // 첫 경고가 한 칸만 남은 시점에 보여도 다음 여섯 칸을 시야에서 빠뜨리지 않는다.
  marks.computeBoundingSphere();
  if (import.meta.env?.DEV) marks.name = 'FloodMark';
  return marks;
}

function stripe(x: number, z: number) {
  const crack = new InstancedMesh(
    new BoxGeometry(0.14, 0.08, 1.73),
    new MeshBasicMaterial({ color: 0xffb726 }),
    10,
  );
  const pose = new Matrix4();
  let index = 0;
  for (const s of [-1, 1])
    for (let i = 0; i < 5; i++) {
      pose.makeRotationY(0.26 * (i % 2 ? -1 : 1));
      pose.setPosition(s * (1.73 + 0.06 * i), 0, (i - 2) * 1.56);
      crack.setMatrixAt(index++, pose);
    }
  crack.position.set(x, 0.08, z);
  return crack;
}

export function waterBridge(scene: Scene, offset = 0) {
  const roof = new Masonry(),
    rune = new RingGeometry(0.68, 0.88, 4);
  const root = new Group();
  root.position.z = offset;
  if (offset) {
    root.matrixAutoUpdate = false;
    root.matrix.set(1, 0, 0, 0, 0, 1, -gradient, -gradient * 10, 0, 0, 1, offset, 0, 0, 0, 1);
  }
  const glow = new MeshBasicMaterial({ color: 0xacfcff, side: DoubleSide });
  for (const z of [-12, -24, -36]) {
    roof.block(0, -0.65, z, 10.4, 1.36, 4, slate);
    roof.block(0, -0.09, z, 10.53, 0.22, 3.89, 0x6a7477);
    if (!offset) {
      for (const side of [-1, 1]) roof.block(side * 5, 0.46, z, 0.22, 0.08, 4.05, 0xd8a04b);
    }
    const mark = new Mesh(rune, glow);
    mark.rotation.x = -Math.PI / 2;
    mark.position.set(0, 0.085, z);
    if (import.meta.env?.DEV && !offset) mark.name = 'FloodAnchor';
    root.add(mark);
    for (const s of [-1, 1]) {
      roof.block(s * 5, 0, z, 0.35, 0.74, 4, gilded);
      roof.block(s * 5, 0.42, z, 0.65, 1, 0.8, slate);
    }
  }
  root.add(roof.mesh());
  scene.add(root);
  const decks = ([-18, -30] as const).flatMap((z) =>
    (['left', 'right'] as const).map((side) => {
      const x = side === 'left' ? -2.56 : 2.56;
      const block = new Masonry();
      for (let i = 0; i < 8; i++)
        block.block(x, -0.33, z + i - 3.5, 5.07, 0.7, 0.97, i % 2 ? 0x925d3a : 0xbb8a59);
      if (!offset) block.block(x, 0.035, z + 2.9, 4.2, 0.02, 2.05, 0x172d42);
      const panel = block.mesh();
      const warning = stripe(x, z),
        marks = scaleMarks(!offset);
      marks.position.set(x, offset ? 0.11 : 0.058, z + 2.9);
      if (import.meta.env?.DEV && !offset) panel.name = 'FloodDeck' + side;
      root.add(panel, warning, marks);
      return { panel, side, warning, marks };
    }),
  );
  return (w: World) => {
    const clock = w.field!.rift ?? w.field!.clockwork!;
    root.visible = Math.abs(w.z - (offset - 24)) < 140;
    const { down, warning, remaining } = clock.timing;
    for (const d of decks) {
      d.panel.position.y =
        (clock.zone === 'bridge' || clock.zone === 'slope') && d.side === down ? -2.85 : 0;
      d.warning.visible = d.marks.visible =
        (clock.zone === 'bridge' || clock.zone === 'slope') && d.side === warning;
      d.marks.count = Math.ceil(remaining / 10);
    }
  };
}

function dial(scene: Scene, z: number, r: number) {
  const plate = new Masonry();
  for (let i = 0; i < 60; i++) {
    const a = (i * Math.PI) / 30;
    plate.block(
      (r - 0.72) * Math.sin(a),
      0.065,
      z - (r - 0.72) * Math.cos(a),
      i % 5 ? 0.093 : 0.32,
      0.03,
      i % 5 ? 0.84 : 1.75,
      gilded,
      0,
      -a,
    );
  }
  for (const side of [-1, 1]) {
    const mark = new Mesh(
      new RingGeometry(1.2, 1.4, 4),
      new MeshBasicMaterial({ color: 0xa2ecfc, side: DoubleSide }),
    );
    mark.rotation.x = -Math.PI / 2;
    mark.position.set(0, 0.083, z + side * 10);
    scene.add(mark);
  }
  const sectors = (['left', 'right'] as Side[]).map((side) => {
    const sign = side === 'left' ? -1 : 1;
    // 돌격 고리의 아래쪽이 바닥과 만나는 안쪽 가장자리는 비운다.
    plate.block(sign * 8.12, 0.015, z, 3.58, 0.014, 2.08, 0x162d43);
    const cut = new Mesh(
      new RingGeometry(4, r, 48, 1, (sign === 1 ? 0 : Math.PI) - dryAngle, 2 * dryAngle),
      new MeshBasicMaterial({ side: DoubleSide, transparent: true, depthWrite: false }),
    );
    cut.position.set(0, 0.093, z);
    cut.rotation.x = -Math.PI / 2;
    const marks = scaleMarks(true);
    marks.position.set(sign * 8, 0.058, z);
    const edges = new Masonry();
    for (const s of [-1, 1])
      for (let i = 0; i < 8; i++) {
        const length = (r - 4) / 8;
        const radius = 4 + length * (i + 0.5);
        const a = s * dryAngle;
        edges.block(
          sign * radius * Math.cos(a),
          0.116,
          z + radius * Math.sin(a),
          length * 1.15,
          0.083,
          0.18,
          gilded,
          0,
          -sign * a + (i % 2 ? 0.19 : -0.19),
        );
      }
    const crack = edges.mesh();
    crack.material.emissive.setHex(0xd87502);
    scene.add(cut, marks, crack);
    return { cut, side, marks, crack };
  });
  scene.add(plate.mesh());
  return (w: World) => {
    const c = w.field!.clockwork!,
      active = w.field!.boss?.arena.z === z;
    const { down, warning, remaining } = c.timing;
    for (const { cut, side, marks, crack } of sectors) {
      cut.visible = active && (down === side || warning === side);
      cut.material.color.setHex(down === side ? 0x093456 : 0xfba735);
      cut.material.opacity = down === side ? 0.83 : 0.16;
      crack.visible = marks.visible = active && warning === side;
      marks.count = Math.ceil(remaining / 10);
    }
  };
}

export function capital(scene: Scene, foreground: Plane) {
  skyline(scene, foreground);
  const bridge = waterBridge(scene),
    guards = dial(scene, -192, 20),
    king = dial(scene, -470, 22);
  const road = new Masonry();
  for (let i = 0; i < 123; i++) {
    road.block(-85, -0.4, -2 * i - 1, 5.5, 0.83, 1.97, 0x715841);
    for (const s of [-1, 1]) road.block(-85 + s * 2.66, 0.04, -2 * i, 0.16, 0.14, 2, gilded);
  }
  for (const z of [0, -246]) road.block(-45, -0.41, z, 85, 0.86, 5.5, 0x85603e);
  const shortcut = road.mesh();
  scene.add(shortcut);
  const cogwheel = new Group(),
    gold = new MeshStandardMaterial({ color: 0xe3af68, roughness: 0.47, metalness: 0.43 });
  const ring = new Mesh(new TorusGeometry(1.54, 0.32, 7, 24), gold);
  cogwheel.add(ring);
  cogwheel.position.set(gear.x, 2.2, gear.z);
  for (let i = 0; i < 12; i++) {
    const a = (Math.PI * i) / 6;
    const tooth = new Mesh(new BoxGeometry(0.47, 0.81, 0.64), gold);
    tooth.rotation.z = a;
    tooth.position.set(-1.84 * Math.sin(a), 1.84 * Math.cos(a), 0);
    cogwheel.add(tooth);
  }
  const hand = new Group(),
    blade = new Mesh(new BoxGeometry(1.06, 0.14, 18), new MeshBasicMaterial({ color: 0xff5347 }));
  blade.position.set(0, 0.24, -13);
  const center = new Mesh(
    new BoxGeometry(0.22, 0.18, 18),
    new MeshBasicMaterial({ color: 0xffedaa }),
  );
  blade.add(center);
  hand.add(blade);
  hand.position.z = -470;
  // 무음 박자에는 반전될 위치에 금색 잔상을 고정하고 다음 진행 방향을 바닥에 찍는다.
  const future = new Group();
  const echo = new Mesh(
    new BoxGeometry(0.36, 0.03, 18),
    new MeshBasicMaterial({ color: 0xffe887 }),
  );
  echo.position.set(0, 0.105, -13);
  future.add(echo);
  const indicators = new Group();
  const arrowInk = new MeshBasicMaterial({ color: 0xffdd7a });
  for (const r of [5, 10, 16, 20])
    for (const flank of [-1, 1]) {
      const mark = new Mesh(new BoxGeometry(1.25, 0.04, 0.21), arrowInk);
      mark.position.set(1.38, 0.133, -r + flank * 0.37);
      mark.rotation.y = flank * 0.63;
      indicators.add(mark);
    }
  future.add(indicators);
  future.position.z = -470;
  scene.add(future);
  const wreck = new Masonry();
  for (const side of [-1, 1]) {
    wreck.block(side * 2, 0.84, -478, 1.6, 2.4, 2, 0xd38d39, side * 0.72);
    wreck.block(side * 2, 0.83, -477, 1.2, 1.99, 0.07, 0x241d2f, side * 0.72);
  }
  wreck.block(0, 1, -488, 1.68, 0.34, 15, 0xe1b354, -0.04);
  const remains = wreck.mesh();
  scene.add(hand, cogwheel, remains);
  return (w: World) => {
    const data = w.campaign!.data,
      c = w.field!.clockwork!;
    shortcut.visible = data.shortcutOpen;
    cogwheel.visible = Math.abs(w.z - gear.z) < 67;
    cogwheel.rotation.z = data.shortcutOpen ? 0 : w.tick * 0.013;
    gold.emissive.setHex(data.shortcutOpen ? 0x247f92 : 0xad5206);
    hand.visible = c.zone === 'eclipse' && w.field!.eclipse.active;
    hand.rotation.y = -clockAngle(c.handAge());
    future.visible = hand.visible && c.reversing;
    if (future.visible) {
      future.rotation.y = -clockAngle(c.handAge(c.reverseAt! - c.age));
      indicators.scale.x = -c.direction;
      echo.material.color.setHex(c.reverseAt! - c.age < 18 ? 0xfff5c2 : 0xe9ad32);
    }
    blade.material.color.setHex(c.age < 0 ? 0xffc44a : 0xff5347);
    remains.visible = data.bosses.eclipse;
    guards(w);
    king(w);
    bridge(w);
  };
}
