import {
  Color,
  CylinderGeometry,
  DodecahedronGeometry,
  Float32BufferAttribute,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  RingGeometry,
  DoubleSide,
  type Object3D,
  type Plane,
  type Scene,
} from 'three';
import { mulberry32 } from '../../../domain/shared/prng';
import type { Site } from '../../../domain/world/graph';
import type { Field } from '../../../simulation/field/field';
import type { World } from '../../../simulation/worldRuntime';
import { Masonry } from './masonry';
import { emitLight } from '../../engine/bloom';

function remembrance(site: Masonry, x: number, y: number, z: number, tilt: number) {
  site.block(x, y + 1, z, 0.23, 3.5, 0.14, 0xc1d6f2, tilt);
  site.block(x - 1.4 * Math.sin(tilt), y + 2.35, z, 1, 0.16, 0.22, 0xeabb76, tilt);
  site.block(x - 1.86 * Math.sin(tilt), y + 2.78, z, 0.17, 0.82, 0.21, 0x272139, tilt);
}

// 정상의 바깥쪽에 비스듬히 갈라진 석벽만 남긴다. 윗면도 기울여 발판과 구별한다.
function brokenWalls(mass: Masonry, summit: Site) {
  const shard = new CylinderGeometry(1, 0.13, 1, 5);
  const edge = shard.getAttribute('position');
  for (let i = 0; i < edge.count; i++) {
    const y = edge.getY(i);
    edge.setY(i, y + 0.13 * edge.getX(i) - 0.065 * edge.getZ(i));
  }
  function wall(
    dx: number,
    dy: number,
    dz: number,
    r: number,
    h: number,
    tilt: number,
    tint: number,
  ) {
    const x = summit.x + dx,
      y = summit.elevation + dy,
      z = summit.z + dz;
    mass.block(x, y, z, r, h, r * 0.76, tint, tilt, 0.36, shard);
    mass.block(
      x + 0.6 * r,
      y - 0.11 * h,
      z,
      r * 0.57,
      h * 0.71,
      r * 0.58,
      tint,
      tilt - 0.14,
      -0.38,
      shard,
    );
    mass.block(
      x - 0.54 * r - tilt * h * 0.32,
      y + 0.29 * h,
      z + 0.18 * r,
      r * 0.32,
      h * 0.72,
      r * 0.42,
      tint,
      tilt,
      -0.25,
      shard,
    );
  }
  // 청회색 먼 벽과 보라색 앞 파편 사이로 안개가 지나간다. 아래 끝이 뜰에 닿지 않게 높이를 엇갈린다.
  wall(-91, -1.2, -92, 12, 22, -0.13, 0x557a99);
  wall(-63, -5.1, -84, 5.2, 10, -0.09, 0x577a99);
  wall(58, -0.4, -88, 8, 16, 0.21, 0x597f9e);
  wall(93, -2.5, -95, 13, 20, 0.18, 0x6084a3);
  wall(-48, 2.4, -44, 6, 15, -0.24, 0x6b6087);
  wall(-32, -2.7, -36, 2.8, 6.8, -0.38, 0x83799f);
  wall(68, 2.5, -57, 6.8, 17, 0.17, 0x655b84);
  wall(34, -1.2, -38, 3.2, 8.5, 0.32, 0x86789f);
}

function cloudVeils(mist: Object3D, summit: Site) {
  // 운무와 함께 움직이고 뒤의 돌이 비치도록 면 가장자리로 갈수록 투명하게 한다.
  const haze = new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });
  function veil(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    tint: number,
    strength: number,
  ) {
    const sheet = new PlaneGeometry(w, h, 56, 12);
    const points = sheet.getAttribute('position'),
      color = new Color(tint),
      colors = [];
    for (let i = 0; i < points.count; i++) {
      const u = (points.getX(i) * 2) / w,
        v = (points.getY(i) * 2) / h;
      const wave = Math.sin(u * 5 + x) * 0.14 + Math.sin(u * 13 + z) * 0.045;
      points.setY(i, h * (wave + v * (0.5 + 0.09 * Math.cos(8 * u + y))));
      colors.push(color.r, color.g, color.b, strength * (1 - u ** 2) * (1 - v ** 2) ** 2);
    }
    sheet.setAttribute('color', new Float32BufferAttribute(colors, 4));
    const cloud = new Mesh(sheet, haze);
    cloud.position.set(summit.x + x, summit.elevation + y, summit.z + z);
    mist.add(cloud);
  }
  // 뒤의 푸른 층 아래로 석벽을 내리고 앞쪽 안개가 단면 중간만 가로지른다.
  veil(-83, -5, -69, 94, 15, 0x9eafcf, 0.84);
  veil(78, -4, -73, 90, 17, 0x9eaecd, 0.92);
  veil(-49, -1.7, -25, 52, 4.2, 0xcbbddf, 0.93);
  veil(-42, -4.5, -21, 39, 3.7, 0xbfb4dd, 0.59);
  veil(59, 0.3, -33, 66, 5.6, 0xcbbcdf, 0.89);
  veil(40, -5.1, -22, 39, 4.2, 0xc1b4dc, 0.79);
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
  brokenWalls(mass, upper);
  const memorials = mass.mesh(),
    mist = clouds.mesh();
  memorials.material.clippingPlanes = [foreground];
  mist.material.emissive.setHex(0x413462);
  cloudVeils(mist, upper);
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
