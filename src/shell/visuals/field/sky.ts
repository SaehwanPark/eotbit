import {
  Color,
  CylinderGeometry,
  DodecahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  RingGeometry,
  DoubleSide,
  type Plane,
  type Scene,
} from 'three';
import { mulberry32 } from '../../../domain/shared/prng';
import type { Field } from '../../../simulation/field/field';
import type { World } from '../../../simulation/worldRuntime';
import { Masonry } from './masonry';
import { emitLight } from '../../engine/bloom';

function remembrance(site: Masonry, x: number, y: number, z: number, tilt: number) {
  site.block(x, y + 1, z, 0.23, 3.5, 0.14, 0xc1d6f2, tilt);
  site.block(x - 1.4 * Math.sin(tilt), y + 2.35, z, 1, 0.16, 0.22, 0xeabb76, tilt);
  site.block(x - 1.86 * Math.sin(tilt), y + 2.78, z, 0.17, 0.82, 0.21, 0x272139, tilt);
}

// 회랑 바깥의 부유 잔해는 같은 섬에서 보이는 높이보다 낮게 배치한다.
export function sky(scene: Scene, field: Field, foreground: Plane) {
  const mass = new Masonry(),
    clouds = new Masonry(),
    stone = new DodecahedronGeometry(1),
    island = new CylinderGeometry(1, 0.38, 1, 8),
    random = mulberry32(1265);
  scene.background = new Color(0x908ebf);
  for (const s of field.layout.graph.sites) {
    for (let i = 0; i < 26; i++) {
      const a = random() * Math.PI * 2,
        d = s.flatRadius + 20 + random() * 45;
      const x = s.x + d * Math.sin(a),
        z = s.z + d * Math.cos(a);
      if (field.terrain.edgeDistance(x, z) < 15) continue;
      const y = s.elevation - 17 - random() * 12;
      const r = 6 + random() * 10;
      clouds.block(
        x,
        y,
        z,
        r,
        r * 0.43,
        r * 1.56,
        i % 2 ? 0xc6b6df : 0xa49ad4,
        random() * 0.3,
        a,
        stone,
      );
      if (i % 5) continue;
      mass.block(x, y + 9, z, 3.2, 10, 3.2, 0x544973, 0.04, a, island);
      mass.block(x, y + 14, z, 3.45, 0.76, 3.45, 0xaca6d4, 0.04, a, island);
      remembrance(mass, x, y + 14, z, 0.27);
    }
  }
  const upper = field.eclipse.summit;
  // 정상에서 내려다보이는 다섯 지역의 실루엣.
  const colors = [0x619972, 0x4f95ad, 0xb76246, 0xbdd9ec, 0xe6ab42];
  for (let i = 0; i < 5; i++) {
    const a = (i - 2) * 0.68;
    const x = upper.x + Math.sin(a) * 46,
      z = upper.z - Math.cos(a) * 44,
      y = upper.elevation - 11 - 3 * (i % 2);
    mass.block(x, y - 5, z, 8, 10, 8, 0x484364, 0, a, island);
    mass.block(x, y, z, 8, 0.82, 8, colors[i]!, 0, a, island);
    for (let k = -2; k <= 2; k++) {
      const h = 1 + random() * 3;
      if (i === 0) mass.block(x + k * 2, y + h / 2, z, 0.7, h, 1, 0x9ca595, 0, k * 0.2);
      if (i === 1) mass.block(x + k * 2, y + 0.6, z, 1.56, 1, 3.56, 0x563f4d, 0, k * 0.2, island);
      if (i === 2) mass.block(x + k * 2, y + h / 2, z, 1.4, h * 1.4, 4.7, 0x9b493a, 0, k * 0.23);
      if (i === 3) mass.block(x + k * 2, y + 1, z, 2, h * 0.77, 2, 0xe3edf6, 0, k * 0.3, stone);
      if (i === 4) {
        mass.block(x + k * 2, y + h / 2, z, 1.64, h, 1.64, 0x5b5575);
        mass.block(x + k * 2, y + h, z, 1.38, 1, 1.38, 0xe8b362, Math.PI, 0, island);
      }
    }
  }
  const memorials = mass.mesh(),
    mist = clouds.mesh();
  memorials.material.clippingPlanes = [foreground];
  mist.material.emissive.setHex(0x413462);
  scene.add(memorials, mist);
  const disk = new Mesh(
    new CylinderGeometry(upper.flatRadius, upper.flatRadius - 1, 1.2, 96),
    new MeshStandardMaterial({ color: 0x666593, roughness: 0.79 }),
  );
  disk.position.set(upper.x, upper.elevation - 0.6, upper.z);
  const line = new MeshBasicMaterial({ color: 0xffd99b, side: DoubleSide });
  const halo = new Mesh(new RingGeometry(12, 12.42, 112), line);
  halo.position.set(upper.x, upper.elevation + 20, upper.z - 22);
  for (const radius of [6, 15, upper.flatRadius - 0.6]) {
    const ring = new Mesh(new RingGeometry(radius - 0.12, radius, 96), line);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.62;
    disk.add(ring);
    emitLight(ring);
  }
  const blades = new Masonry();
  for (let i = 0; i < 23; i++)
    remembrance(
      blades,
      Math.cos(i * 0.14) * 20.8,
      0.5,
      -Math.sin(i * 0.14) * 20.8,
      Math.cos(i * 0.14) * 0.38,
    );
  disk.add(blades.mesh());
  scene.add(disk, halo);
  emitLight(halo);
  return (world: World) => {
    disk.visible = field.eclipse.crossing || field.eclipse.elevated;
    mist.position.x = 2.6 * Math.sin(world.tick / 680);
  };
}
