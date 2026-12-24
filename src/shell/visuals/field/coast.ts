import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Vector3,
  type Scene,
} from 'three';
import { Facets } from '../facets';
import type { World } from '../../../simulation/worldRuntime';
import { mulberry32 } from '../../../domain/shared/prng';

export function coast(scene: Scene) {
  const water = new Mesh(
    new PlaneGeometry(680, 1060),
    new MeshStandardMaterial({ color: 0x122f47, roughness: 0.64 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, -1.9, -225);
  scene.add(water);
  const piers = new Facets(),
    box = new BoxGeometry(),
    pose = new Object3D(),
    random = mulberry32(301);
  function plank(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tint: number,
    roll = 0,
  ) {
    pose.position.set(x, y, z);
    pose.scale.set(w, h, d);
    pose.rotation.set(0, 0, roll);
    pose.updateMatrix();
    piers.stamp(box, pose.matrix, tint);
  }
  for (let i = 0; i < 420; i++) {
    plank(
      random() * 280 - 140,
      -1.87,
      -600 * random() + 50,
      2 + random() * 16,
      0.018,
      0.09 + random() * 0.24,
      0x396178,
      0,
    );
  }
  const spar = new CylinderGeometry(0.08, 0.22, 13, 8);
  for (const [x, z] of [
    [-21, -46],
    [29, -25],
    [-34, -96],
    [26, -174],
    [-23, -259],
    [23, -386],
    [-44, -461],
  ] as const) {
    pose.position.set(x, 4.5, z);
    pose.scale.setScalar(1);
    pose.rotation.set(0, 0, -0.04);
    pose.updateMatrix();
    piers.stamp(spar, pose.matrix, 0x4e3932);
    for (let j = -7; j <= 7; j++) {
      const width = 4.4 - 0.056 * j * j;
      plank(x, -1.3 + j * j * 0.012, z + j, width, 1.9, 1.05, 0x382e2b);
      plank(x, -0.28 + j * j * 0.012, z + j, width + 0.16, 0.18, 1.05, 0x976441);
    }
    plank(x, 8, z, 8, 0.18, 0.18, 0x614330, -0.06);
    for (const s of [-1, 1]) {
      piers.triangle(
        new Vector3(x, 7.9, z),
        new Vector3(x + s * 3.7, 7.9 + s * 0.2, z),
        new Vector3(x + s * 0.3, 1.8, z),
        new Color(s < 0 ? 0xc8c6aa : 0x867664),
      );
      plank(x + s * 3.5, 0.15, z + 6, 0.35, 4.8, 0.35, 0x634333);
      plank(x + s * 1.8, 0.53, z + 6, 3.8, 0.07, 0.07, 0xb7a379, s * 0.21);
    }
  }
  scene.add(piers.mesh());
  const rails = new Facets();
  for (const x of [-0.8, 0.8]) {
    pose.rotation.set(0, 0, 0);
    pose.scale.set(0.12, 0.1, 19);
    pose.position.set(x, x * 0.028 + 0.08, -481);
    pose.updateMatrix();
    rails.stamp(box, pose.matrix, 0xe4c096);
  }
  for (let i = 0; i < 16; i++) {
    pose.rotation.z = 0.028;
    pose.scale.set(2.4, 0.08, 0.28);
    pose.position.set(0, 0.04, -472 - i * 1.2);
    pose.updateMatrix();
    rails.stamp(box, pose.matrix, 0x835239);
  }
  const track = rails.mesh();
  scene.add(track);
  return (world: World) => {
    track.visible = !!world.campaign?.data.bosses.eclipse;
    water.position.y = -1.9 + 0.018 * Math.sin(world.tick * 0.021);
  };
}
