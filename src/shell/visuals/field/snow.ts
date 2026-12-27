import {
  BufferGeometry,
  BoxGeometry,
  CircleGeometry,
  ConeGeometry,
  CylinderGeometry,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  Points,
  PointsMaterial,
  TorusGeometry,
  type Scene,
  type Plane,
} from 'three';
import {
  farStone,
  handle,
  mirrors,
  receiver,
  seals,
  shrine,
  sun,
} from '../../../domain/world/snow';
import { mulberry32 } from '../../../domain/shared/prng';
import type { World } from '../../../simulation/worldRuntime';
import { Masonry } from './masonry';

type SnowMaterial = MeshBasicMaterial | MeshStandardMaterial | PointsMaterial;

function clipped<T extends SnowMaterial>(material: T, foreground: Plane) {
  material.clippingPlanes = [foreground];
  return material;
}

function gate(x: number, z: number, foreground: Plane) {
  const frame = new Masonry();
  for (const side of [-1, 1]) {
    frame.block(x + side * 6, 3.9, z, 1.1, 8, 1.2, 0x4c6274);
    frame.block(x + side * 6, 6.5, z, 1.4, 0.4, 1.7, 0xbd9451);
    frame.block(x + side * 4.9, 6.7, z, 0.6, 3.6, 1.25, 0x7a93a4, side * -0.8);
  }
  frame.block(x, 8, z, 15, 1, 1.8, 0x41536a);
  frame.block(x, 8.7, z, 16, 0.65, 2.2, 0xe4faff);
  const mesh = frame.mesh();
  mesh.material.clippingPlanes = [foreground];
  return mesh;
}

function snowfall(scene: Scene, foreground: Plane) {
  const count = 240;
  const cell = 36;
  const random = mulberry32(1903);
  const base = new Float32Array(count * 3);
  const phase = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    base[i * 3] = random() * cell - cell * 0.5;
    base[i * 3 + 1] = 0.4 + random() * 6;
    base[i * 3 + 2] = random() * cell - cell * 0.5;
    phase[i] = random() * Math.PI * 2;
  }
  const geometry = new BufferGeometry();
  const positions = new Float32BufferAttribute(base, 3);
  positions.setUsage(DynamicDrawUsage);
  geometry.setAttribute('position', positions);
  const material = clipped(
    new PointsMaterial({
      color: 0x8aa7bf,
      size: 1.7,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    }),
    foreground,
  );
  const flakes = new Points(geometry, material);
  flakes.frustumCulled = false;
  scene.add(flakes);
  let tick = -1;
  return (w: World) => {
    if (w.tick === tick) return;
    tick = w.tick;
    const wind = w.tick * 0.024;
    for (let i = 0; i < count; i++) {
      const angle = phase[i]!;
      const fall = (w.tick * 0.012 + angle * 0.61) % 6;
      // 한꺼번에 순간 이동하지 않도록 각 눈송이를 가까운 반복 위치에 둔다.
      const x = base[i * 3]!,
        z = base[i * 3 + 2]!;
      const gridX = Math.round((w.x - x) / cell) * cell;
      const gridZ = Math.round((w.z - z) / cell) * cell;
      positions.setXYZ(
        i,
        gridX + x + Math.sin(wind + angle) * 0.16,
        0.4 + ((base[i * 3 + 1]! - 0.4 + 6 - fall) % 6),
        gridZ + z + Math.cos(wind * 0.83 + angle) * 0.08,
      );
    }
    positions.needsUpdate = true;
  };
}

export function snow(scene: Scene, foreground: Plane) {
  const grove = new Masonry(),
    pine = new ConeGeometry(1, 1, 6),
    random = mulberry32(499);
  for (let i = 0; i < 390; i++) {
    const z = 85 - random() * 520;
    if (Math.abs(z + 54) < 27) continue;
    const x = (random() > 0.5 ? 1 : -1) * (28 + random() * 40);
    const height = 5 + random() * 11;
    grove.block(x, -4, z, 0.68, height + 14, 0.68, 0x41353a);
    for (let j = 0; j < 3; j++) {
      const y = height * (j * 0.21 + 0.04);
      const width = height * (0.23 - j * 0.034);
      grove.block(x, y, z, width, height * 0.56, width, 0x37485b, 0, x, pine);
      grove.block(x, y + 0.61, z, width * 0.88, height * 0.5, width * 0.88, 0xecf5fe, 0, x, pine);
    }
  }
  const ruins = new Masonry(),
    pillar = new CylinderGeometry(0.82, 1.05, 1, 8);
  for (let i = 0; i < 36; i++) {
    if (i % 9 < 2 || i % 9 > 7) continue;
    const a = (i * Math.PI) / 18,
      x = Math.sin(a) * 26,
      z = -54 + Math.cos(a) * 26;
    const h = 5 + 4 * Math.cos(i * 1.25);
    ruins.block(x, h * 0.5 - 2, z, 1, h + 4, 1, 0x557087, 0, a, pillar);
    ruins.block(x, h, z, 1.22, 0.7, 1.22, 0xabcde0, 0, a, pillar);
    ruins.block(x, h + 0.53, z, 1.32, 0.54, 1.32, 0xecf6ff, 0, a, pillar);
  }
  for (const { x, z } of [sun, receiver, handle, ...mirrors, farStone, shrine]) {
    ruins.block(x, 0.46, z, 0.61, 1.22, 0.61, 0x2a415d, 0, 0, pillar);
    ruins.block(x, 1.08, z, 0.7, 0.17, 0.7, 0xdfae62, 0, 0, pillar);
  }
  // 고정 광원의 짧은 시범 경로
  ruins.block(-61, 1.6, -63, 2.9, 2, 0.22, 0x52839a, 0, -Math.PI / 4);
  ruins.block(-61, 1.6, -60, 0.14, 0.14, 6, 0xfed570);
  ruins.block(-64, 1.6, -63, 6, 0.14, 0.14, 0xfed570);
  for (const side of [-1, 1]) {
    for (const x of [2.01, 6.4]) {
      ruins.block(x * side, 3.1, 67.38, 0.24, 6.3, 0.29, 0xb39e84);
    }
    for (const x of [41, 60, 80]) {
      ruins.block(x, 1.36, -54 + side * 3.6, 0.3, 3.92, 0.35, 0x406273);
      ruins.block(
        x,
        3.35,
        -54 + side * 3.6,
        0.51,
        0.92,
        0.51,
        0xc2dbed,
        0,
        0,
        new OctahedronGeometry(),
      );
    }
  }
  for (const x of [0, 1, 2, 3, 4, 5]) {
    ruins.block(0, 1.1 + 0.17 * x, 67.42, 12.8, 0.065, 0.08, 0x8298a2);
  }
  // 각 방의 문양이 향하는 쪽의 반대편에 석판을 붙인다.
  const tablets = [
    { ...receiver, yaw: Math.PI / 2 },
    { ...farStone, yaw: -Math.PI / 2 },
    { x: shrine.x + 8.4, z: 65, yaw: Math.PI },
  ];
  for (const { x, z, yaw } of tablets) {
    const middleX = x - Math.sin(yaw) * 0.23,
      middleZ = z - Math.cos(yaw) * 0.23;
    ruins.block(middleX, 1.88, middleZ, 1.74, 3.25, 0.22, 0x172b43, 0, yaw);
    ruins.block(middleX, 3.34, middleZ, 1.83, 0.09, 0.27, 0xbd9451, 0, yaw);
    ruins.block(middleX, 3.54, middleZ, 1.88, 0.16, 0.49, 0xecf6ff, 0, yaw);
  }
  for (const side of [-1, 1])
    ruins.block(side * 6.4, 6.45, 67.38, 0.36, 0.2, 0.5, 0xdfae62, 0, side * 0.12);
  ruins.block(0, 3, 68, 15, 7, 1, 0x23405a);
  ruins.block(0, 6.8, 68, 16, 0.94, 1.4, 0xeafaff);
  const groveMesh = grove.mesh();
  groveMesh.material.clippingPlanes = [foreground];
  const blocks = ruins.mesh();
  blocks.material.clippingPlanes = [foreground];
  scene.add(groveMesh, blocks, gate(0, -77, foreground), gate(0, -118, foreground));
  const updateSnowfall = snowfall(scene, foreground);
  const brass = clipped(new MeshBasicMaterial({ color: 0xf5c56c }), foreground);
  const sunStone = new Mesh(new OctahedronGeometry(0.74), brass);
  sunStone.position.set(sun.x, 1.8, sun.z);
  const lever = new Mesh(new BoxGeometry(0.2, 1.4, 0.22), brass);
  lever.position.set(handle.x, 1.64, handle.z);
  lever.rotation.z = -0.47;
  scene.add(lever, sunStone);
  const panes = mirrors.map((p) => {
    const pane = new Mesh(
      new BoxGeometry(3.25, 2.44, 0.21),
      clipped(
        new MeshStandardMaterial({ color: 0x264d6c, roughness: 0.12, metalness: 0.42 }),
        foreground,
      ),
    );
    // 전환실에서 종루 너머로 두 거울이 함께 보일 때도 테두리는 거울당 한 번만 그린다.
    const frame = new InstancedMesh(new BoxGeometry(), brass, 4);
    const pose = new Matrix4();
    let index = 0;
    for (const side of [-1, 1]) {
      frame.setMatrixAt(index++, pose.makeScale(3.48, 0.12, 0.32).setPosition(0, 1.25 * side, 0));
      frame.setMatrixAt(index++, pose.makeScale(0.1, 2.46, 0.27).setPosition(1.61 * side, 0, 0));
    }
    pane.add(frame);
    const frost = clipped(
      new MeshBasicMaterial({ color: 0x91ccdb, transparent: true, opacity: 0.56 }),
      foreground,
    );
    for (const side of [-1, 1]) {
      for (const offset of [-0.33, 0, 0.21]) {
        const line = new Mesh(new BoxGeometry(0.072, 1.84, 0.02), frost);
        line.rotation.z = -0.48;
        line.position.set(0.63 * side + offset, 0.16 * side, 0.115 * side);
        pane.add(line);
      }
    }
    pane.position.set(p.x, 2.22, p.z);
    scene.add(pane);
    return pane;
  });
  const beam = Array.from({ length: 3 }, () => {
    const ray = new Mesh(
      new BoxGeometry(0.135, 0.135, 1),
      clipped(new MeshBasicMaterial({ color: 0xffac38 }), foreground),
    );
    scene.add(ray);
    return ray;
  });
  const decks = [40.5, 49.5, 60, 70.5, 79.5].map((x, i) => {
    const length = [3, 15, 6, 15, 3][i]!;
    const deck = new Mesh(
      new BoxGeometry(length, 0.7, 7),
      new MeshStandardMaterial({ color: i === 1 ? 0xd5f9ff : i === 3 ? 0x281938 : 0x6b8499 }),
    );
    deck.position.set(x, -0.35, -54);
    for (const side of [-1, 1]) {
      const trim = new Mesh(
        new BoxGeometry(length, 0.1, 0.13),
        new MeshBasicMaterial({ color: i === 1 ? 0x9effff : i === 3 ? 0xf645a1 : 0xe9bd7b }),
      );
      trim.position.set(0, 0.38, 3.4 * side);
      deck.add(trim);
    }
    scene.add(deck);
    return deck;
  });
  const barrier = new Mesh(
    new BoxGeometry(0.3, 4, 7),
    clipped(
      new MeshStandardMaterial({ color: 0x27182a, transparent: true, opacity: 0.74 }),
      foreground,
    ),
  );
  barrier.position.set(62, 2, -54);
  scene.add(barrier);
  const lock = new Mesh(
    new BoxGeometry(11.8, 7.9, 0.46),
    clipped(new MeshStandardMaterial({ color: 0x34475e }), foreground),
  );
  lock.position.set(0, 3.91, -118);
  scene.add(lock);
  const runes = seals.map((_, i) => {
    const material = clipped(new MeshBasicMaterial({ color: 0xe1e9e8 }), foreground);
    const sides = [4, 3, 36][i]!;
    const form = new TorusGeometry(0.99, 0.158, 7, sides);
    const mark = new Mesh(form, material);
    mark.position.set((i - 1) * 3.1, 4.25, -76);
    if (i === 1) mark.rotation.z = Math.PI / 2;
    scene.add(mark);
    const other = mark.clone();
    other.position.z = -117.4;
    scene.add(other);
    const fill = new Mesh(
      new CircleGeometry(0.965, sides),
      clipped(new MeshBasicMaterial({ color: 0x162b45 }), foreground),
    );
    fill.position.set((i - 1) * 3.1, 4.25, -76.04);
    if (i === 1) fill.rotation.z = Math.PI / 2;
    scene.add(fill);
    const sign = mark.clone();
    const { x, z, yaw } = tablets[i]!;
    sign.position.set(x, 2.42, z);
    sign.scale.setScalar(0.64);
    sign.rotation.y = yaw;
    scene.add(sign);
    return { material, mark, other, fill };
  });
  const mural = [-4, 0, 4].map((x, i) => {
    const glyph = new Mesh(
      new TorusGeometry(1.15, 0.21, 8, i === 1 ? 4 : 36),
      clipped(new MeshBasicMaterial(), foreground),
    );
    glyph.position.set(x, 3.5, 67.45);
    scene.add(glyph);
    return glyph;
  });
  const ending = new Group();
  const disk = new Mesh(
    new CylinderGeometry(3.7, 3.7, 0.3, 48),
    clipped(new MeshBasicMaterial({ color: 0x0a1329 }), foreground),
  );
  disk.rotation.x = Math.PI / 2;
  disk.position.y = 7;
  ending.add(disk);
  const relief = new Masonry();
  for (let n = -4; n <= 4; n++) {
    relief.block(n * 1.64, 0.62, 0, 1.51, 0.84, 0.55, 0x889cba);
    relief.block(n * 1.64 + 0.47, 1.03, 0, 0.34, 0.36, 0.34, 0xbcced6);
    if (Math.abs(n) <= 2)
      relief.block(n, 2.4, 0, 0.43, n % 2 ? 1.06 : 1.91, 0.64, 0xddac51, n * 0.19);
  }
  const reliefMesh = relief.mesh();
  reliefMesh.material.clippingPlanes = [foreground];
  ending.add(reliefMesh);
  ending.position.set(0, 0, -412);
  scene.add(ending);
  return (w: World) => {
    const state = w.field!.snow!,
      data = w.campaign!.data,
      done = data.seals ?? [];
    const solved = done.includes('reflection');
    panes.forEach(
      (pane, i) => (pane.rotation.y = ((solved ? 1 : state.turns[i]!) * Math.PI) / 2 + Math.PI / 4),
    );
    const path = solved ? [sun, ...mirrors, receiver] : state.beam;
    beam.forEach((ray, i) => {
      const a = path[i],
        b = path[i + 1];
      ray.visible = !!a && !!b;
      if (!a || !b) return;
      ray.position.set((a.x + b.x) / 2, 1.89, (a.z + b.z) / 2);
      ray.scale.z = Math.hypot(b.x - a.x, b.z - a.z);
      ray.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
      ray.material.color.setHex(solved ? 0x5affd9 : 0xffad3f);
    });
    const black = w.fighter.polarity === 'black';
    decks[1]!.position.y = black ? -3.2 : -0.35;
    decks[3]!.position.y = black ? -0.35 : -3.2;
    decks[1]!.visible = !black;
    decks[3]!.visible = black;
    barrier.visible = !black;
    const nearGate = w.z >= -76;
    mural.forEach((g, i) =>
      g.material.color.setHex(
        done.includes('chime') || state.note > i ? 0x6affda : i === 1 ? 0xff4286 : 0xeefdff,
      ),
    );
    runes.forEach((rune, i) => {
      const unlocked = done.includes(seals[i]!);
      rune.material.color.setHex(unlocked ? 0xffe2bd : 0xe1e9e8);
      rune.mark.visible = nearGate;
      rune.other.visible = !nearGate;
      rune.fill.material.color.setHex(unlocked ? 0xffe2bd : 0x162b45);
      rune.fill.position.z = nearGate ? -76.04 : -117.44;
    });
    updateSnowfall(w);
    lock.visible = !(data.bosses.monolith && done.length === 3);
    ending.visible = data.bosses.eclipse;
  };
}
