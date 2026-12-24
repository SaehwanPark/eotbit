import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  TorusGeometry,
  type Scene,
  type Plane,
} from 'three';
import { handle, mirrors, receiver, seals, shrine, sun } from '../../../domain/world/snow';
import { mulberry32 } from '../../../domain/shared/prng';
import type { World } from '../../../simulation/worldRuntime';
import { Masonry } from './masonry';

function gate(x: number, z: number) {
  const frame = new Masonry();
  for (const side of [-1, 1]) {
    frame.block(x + side * 6, 3.9, z, 1.1, 8, 1.2, 0x4c6274);
    frame.block(x + side * 6, 6.5, z, 1.4, 0.4, 1.7, 0xbd9451);
    frame.block(x + side * 4.9, 6.7, z, 0.6, 3.6, 1.25, 0x7a93a4, side * -0.8);
  }
  frame.block(x, 8, z, 15, 1, 1.8, 0x41536a);
  frame.block(x, 8.7, z, 16, 0.65, 2.2, 0xe4faff);
  return frame.mesh();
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
  for (const { x, z } of [sun, receiver, handle, ...mirrors, { x: 83, z: -54 }, shrine]) {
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
  ruins.block(0, 3, 68, 15, 7, 1, 0x23405a);
  ruins.block(0, 6.8, 68, 16, 0.94, 1.4, 0xeafaff);
  const blocks = ruins.mesh();
  blocks.material.clippingPlanes = [foreground];
  scene.add(grove.mesh(), blocks, gate(0, -77), gate(0, -118));
  const brass = new MeshBasicMaterial({ color: 0xf5c56c });
  const sunStone = new Mesh(new OctahedronGeometry(0.74), brass);
  sunStone.position.set(sun.x, 1.8, sun.z);
  const lever = new Mesh(new BoxGeometry(0.2, 1.4, 0.22), brass);
  lever.position.set(handle.x, 1.64, handle.z);
  lever.rotation.z = -0.47;
  scene.add(lever, sunStone);
  const panes = mirrors.map((p) => {
    const pane = new Mesh(
      new BoxGeometry(3.25, 2.44, 0.21),
      new MeshStandardMaterial({ color: 0x264d6c, roughness: 0.12, metalness: 0.42 }),
    );
    for (const y of [-1.25, 1.25]) {
      const rim = new Mesh(new BoxGeometry(3.48, 0.12, 0.32), brass);
      rim.position.y = y;
      pane.add(rim);
    }
    const frost = new MeshBasicMaterial({ color: 0x91ccdb, transparent: true, opacity: 0.56 });
    for (const side of [-1, 1]) {
      const edge = new Mesh(new BoxGeometry(0.1, 2.46, 0.27), brass);
      edge.position.x = 1.61 * side;
      pane.add(edge);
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
      new MeshBasicMaterial({ color: 0xffac38 }),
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
    new MeshStandardMaterial({ color: 0x27182a, transparent: true, opacity: 0.74 }),
  );
  barrier.position.set(62, 2, -54);
  scene.add(barrier);
  const lock = new Mesh(
    new BoxGeometry(11.8, 7.9, 0.46),
    new MeshStandardMaterial({ color: 0x34475e }),
  );
  lock.position.set(0, 3.91, -118);
  scene.add(lock);
  const runes = seals.map((_, i) => {
    const material = new MeshBasicMaterial({ color: 0x647985 });
    const form = new TorusGeometry(0.99, 0.158, 7, [4, 3, 36][i]);
    const mark = new Mesh(form, material);
    mark.position.set((i - 1) * 3.1, 4.25, -76);
    scene.add(mark);
    const other = mark.clone();
    other.position.z = -117.4;
    scene.add(other);
    const sign = mark.clone();
    const p = [receiver, { x: 83, z: -54 }, shrine][i]!;
    sign.position.set(p.x, 2.42, p.z);
    sign.scale.setScalar(0.64);
    if (i === 1) sign.rotation.y = -Math.PI / 2;
    scene.add(sign);
    return material;
  });
  const mural = [-4, 0, 4].map((x, i) => {
    const glyph = new Mesh(
      new TorusGeometry(1.15, 0.21, 8, i === 1 ? 4 : 36),
      new MeshBasicMaterial(),
    );
    glyph.position.set(x, 3.5, 67.45);
    scene.add(glyph);
    return glyph;
  });
  const ending = new Group();
  const disk = new Mesh(
    new CylinderGeometry(3.7, 3.7, 0.3, 48),
    new MeshBasicMaterial({ color: 0x0a1329 }),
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
  ending.add(relief.mesh());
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
    barrier.visible = !black;
    mural.forEach((g, i) =>
      g.material.color.setHex(
        done.includes('chime') || state.note > i ? 0x6affda : i === 1 ? 0xff4286 : 0xeefdff,
      ),
    );
    runes.forEach((m, i) => m.color.setHex(done.includes(seals[i]!) ? 0xffce65 : 0x7198b2));
    lock.visible = !(data.bosses.monolith && done.length === 3);
    ending.visible = data.bosses.eclipse;
  };
}
