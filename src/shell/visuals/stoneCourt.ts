import {
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  IcosahedronGeometry,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Vector3,
} from 'three';
import { mulberry32 } from '../../domain/shared/prng';
import { ROOM_RADIUS } from '../../simulation/worldRuntime';

const TAU = Math.PI * 2;

// 돌판과 주변 조형물은 시드마다 한 번만 빚어 정적인 삼각형 묶음으로 올린다.
class Facets {
  private readonly positions: number[] = [];
  private readonly colors: number[] = [];
  private readonly color = new Color();
  private readonly vertex = new Vector3();

  triangle(a: Vector3, b: Vector3, c: Vector3, tint: Color) {
    this.positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    for (let i = 0; i < 3; i++) this.colors.push(tint.r, tint.g, tint.b);
  }

  stamp(geometry: BufferGeometry, matrix: Matrix4, tint: number, shade = 1) {
    this.color.set(tint).multiplyScalar(shade);
    const position = geometry.getAttribute('position');
    const index = geometry.index;
    const count = index?.count ?? position.count;
    for (let i = 0; i < count; i++) {
      this.vertex.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(matrix);
      this.positions.push(this.vertex.x, this.vertex.y, this.vertex.z);
      this.colors.push(this.color.r, this.color.g, this.color.b);
    }
  }

  mesh() {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3));
    geometry.computeVertexNormals();
    const mesh = new Mesh(
      geometry,
      new MeshStandardMaterial({ vertexColors: true, roughness: 0.84, side: DoubleSide }),
    );
    mesh.receiveShadow = true;
    return mesh;
  }
}

function point(radius: number, angle: number, height: number) {
  return new Vector3(Math.sin(angle) * radius, height, Math.cos(angle) * radius);
}

function paving(surface: Facets, rng: () => number) {
  const tint = new Color();
  function arc(
    inner: number,
    outer: number,
    start: number,
    end: number,
    height: number,
    color: number,
    light: number,
  ) {
    tint.set(color).multiplyScalar(light);
    const segments = Math.ceil(((end - start) * outer) / 0.45);
    let a = point(inner, start, height);
    let b = point(outer, start, height);
    for (let i = 1; i <= segments; i++) {
      const angle = start + ((end - start) * i) / segments;
      const c = point(inner, angle, height);
      const d = point(outer, angle, height);
      surface.triangle(a, b, d, tint);
      surface.triangle(a, d, c, tint);
      a = c;
      b = d;
    }
  }
  for (let row = 0; row < 11; row++) {
    const count = (row + 1) * 4;
    const start = row * 1.25;
    const offset = rng() * TAU;
    for (let tile = 0; tile < count; tile++) {
      const angle = offset + (tile * TAU) / count;
      const inset = 0.009 / (row + 1);
      arc(
        start + 0.011,
        start + 1.238,
        angle + inset,
        angle + TAU / count - inset,
        0,
        row % 5 === 0 ? 0x546973 : 0x60737b,
        0.84 + rng() * 0.24,
      );
    }
  }
  for (const r of [1.19, 1.32, 6.23, 6.33, 12.8, 13.03])
    arc(r - 0.018, r + 0.018, 0, TAU, 0.005, 0xa8b9b7, 1);
  for (let i = 0; i < 64; i++) {
    const angle = (i * TAU) / 64;
    const major = i % 8 === 0;
    arc(major ? 5.88 : 6.09, 6.18, angle - 0.006, angle + 0.006, 0.007, 0xc2d0c8, 1);
    if (major) {
      const corners = [
        point(5.3, angle, 0.006),
        point(5.6, angle - 0.033, 0.006),
        point(5.86, angle, 0.006),
        point(5.6, angle + 0.033, 0.006),
      ] as const;
      surface.triangle(corners[0], corners[1], corners[2], tint);
      surface.triangle(corners[0], corners[2], corners[3], tint);
    }
  }
}

export function createCourt(seed: number) {
  const rng = mulberry32(seed);
  const court = new Facets();
  const props = new Facets();
  const box = new BoxGeometry();
  const rock = new IcosahedronGeometry(1, 0);
  const pillar = new CylinderGeometry(0.84, 1, 1, 6);
  const base = new CylinderGeometry(1, 1, 1, 112);
  const shape = new Object3D();
  shape.position.y = -1.013;
  shape.scale.set(ROOM_RADIUS + 1.6, 2, ROOM_RADIUS + 1.6);
  shape.updateMatrix();
  court.stamp(base, shape.matrix, 0x364951);
  paving(court, rng);

  // 네 방향은 석주 사이를 비워 시선이 멀리 이어지게 한다.
  for (let i = 0; i < 16; i++) {
    if (i % 4 === 0) continue;
    const angle = (TAU * i) / 16;
    const h = (i % 2 === 0 ? 1.6 : 3.2) + rng() * 1.8;
    const pos = point(14, angle, 0);
    shape.rotation.set(0, angle, 0);
    shape.position.copy(pos);
    shape.scale.set(1.3, 0.6, 1.2);
    shape.updateMatrix();
    props.stamp(box, shape.matrix, 0x3f4f55);
    shape.rotation.z = (rng() - 0.5) * 0.12;
    shape.position.y = h * 0.5;
    shape.scale.set(0.74, h, 0.73);
    shape.updateMatrix();
    props.stamp(box, shape.matrix, 0x516268);
    shape.position.y = h - 0.32;
    shape.scale.set(0.86, 0.1, 0.87);
    shape.updateMatrix();
    props.stamp(box, shape.matrix, 0xb9ad8a);
  }

  for (let i = 0; i < 170; i++) {
    const a = rng() * TAU;
    const r = 13.5 + rng() * 1.6;
    shape.position.copy(point(r, a, -0.12));
    shape.rotation.set(rng(), a, rng() * 0.4);
    shape.scale.set(0.2 + rng(), 0.15 + rng() * 0.48, 0.25 + rng() * 0.58);
    shape.updateMatrix();
    props.stamp(rock, shape.matrix, 0x485e65, 0.65 + rng() * 0.6);
  }

  const grass = new Color();
  for (let i = 0; i < 1400; i++) {
    const a = rng() * TAU;
    const r = 12.9 + rng() * 1.6;
    const y = 0.01 + rng() * 0.08;
    const foot = point(r, a, y);
    const tip = point(r, a, y + 0.12 + rng() * 0.35);
    tip.x += 0.16 + rng() * 0.1;
    grass.set(0x829482).multiplyScalar(0.7 + rng() * 0.7);
    props.triangle(foot, point(r, a + 0.005, y), tip, grass);
  }

  for (let i = 0; i < 88; i++) {
    const a = (i / 88) * TAU;
    const r = 31 + rng() * 75;
    const peak = 1 + rng() * r * 0.26;
    shape.position.copy(point(r, a, peak - 23));
    shape.rotation.set(rng() * 0.25, a, (rng() - 0.5) * 0.26);
    shape.scale.set(5 + rng() * 14, 40, 5 + rng() * 6);
    shape.updateMatrix();
    props.stamp(pillar, shape.matrix, 0x526875, 0.66 + rng() * 0.52);
  }
  const ground = court.mesh();
  const ruins = props.mesh();
  ruins.castShadow = true;
  ground.add(ruins);
  for (const geometry of [box, rock, pillar, base]) geometry.dispose();
  return { ground, ruins };
}
