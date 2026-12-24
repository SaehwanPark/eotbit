import { coastHeight } from './coast';
import { riftHeight } from './rift';
import { createNoise2D } from 'simplex-noise';
import { mulberry32 } from '../shared/prng';
import { roadRadius, walkMargin, landingSpan } from './connections';
import type { Graph, Route } from './graph';

export const tileSize = 64;
const skirt = 16;
const down = (v: number) => Math.floor((v - 48) / tileSize) * tileSize;
const up = (v: number) => Math.ceil((v + 48) / tileSize) * tileSize;
function smooth(t: number) {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
}

export class Terrain {
  readonly minX: number;
  readonly minZ: number;
  readonly maxX: number;
  readonly maxZ: number;
  private readonly width: number;
  private readonly heights: Float32Array;
  private readonly edges: Float32Array;
  private readonly paving: Float32Array;

  constructor(graph: Graph, seed: number, stage = 1) {
    const xs = graph.sites.map((s) => s.x),
      zs = graph.sites.map((s) => s.z);
    this.minX = down(Math.min(...xs));
    this.maxX = up(Math.max(...xs));
    this.minZ = down(Math.min(...zs));
    this.maxZ = up(Math.max(...zs));
    this.width = this.maxX - this.minX + 1;
    const size = this.width * (this.maxZ - this.minZ + 1);
    this.heights = new Float32Array(size);
    this.edges = new Float32Array(size).fill(skirt);
    this.paving = new Float32Array(size);
    for (const { x, z, elevation, flatRadius } of graph.sites)
      this.stamp(x, z, elevation, flatRadius, flatRadius * 0.76);
    for (const route of graph.routes) this.road(route);
    const noise = createNoise2D(mulberry32(seed));
    const gate = graph.sites[4]!,
      shore = graph.sites[10]!;
    for (let z = this.minZ; z <= this.maxZ; z++) {
      for (let x = this.minX; x <= this.maxX; x++) {
        const i = this.index(x, z),
          edge = this.edges[i]!;
        const rough =
          noise(x / 28, z / 28) + 0.48 * noise(x / 10, z / 10) + 0.2 * noise(x / 4, z / 4);
        const drop = smooth((edge - 2) / 14);
        let height = this.heights[i]!;
        if (stage === 7) height = riftHeight(z);
        if (stage === 2) {
          height += coastHeight(x, z, gate, shore);
          // 비탈의 절벽은 가운데에서만 끊긴다. 양끝은 낮은 물가에서 걸어 오르는 경사로다.
          const along = Math.abs(z + 126);
          const shelf =
            Math.max(0, Math.min(1, (17 - along) / 6)) *
            Math.min(1, Math.max(0, (17 - Math.abs(x)) / 5));
          height += shelf * (x < -3 ? 1.25 : x > 4 ? -1.15 : 0);
        }
        this.heights[i] =
          height + (rough * 7 - height - 23) * drop + smooth((edge - 0.5) / 5) * rough * 1.3;
        this.paving[i] = smooth(this.paving[i]! + rough * 0.32);
      }
    }
  }

  private index(x: number, z: number) {
    return (z - this.minZ) * this.width + x - this.minX;
  }

  private stamp(cx: number, cz: number, height: number, radius: number, paved: number) {
    const extent = radius + skirt;
    for (let z = Math.floor(cz - extent); z <= cz + extent; z++) {
      for (let x = Math.floor(cx - extent); x <= cx + extent; x++) {
        const distance = Math.sqrt((x - cx) ** 2 + (z - cz) ** 2);
        this.paint(x, z, distance, height, radius, paved);
      }
    }
  }

  // 도로의 가장 가까운 지점에 격자를 투영한다. 경사면에서 표본을 반올림하면 계단이 생긴다.
  private road({ from, to }: Route) {
    const dx = to.x - from.x,
      dz = to.z - from.z;
    const length = Math.hypot(dx, dz);
    const span = length - from.flatRadius - to.flatRadius;
    const shelf = landingSpan(span);
    const ramp = span / 2 - shelf;
    const extent = roadRadius + skirt;
    const right = Math.max(from.x, to.x) + extent;
    const bottom = Math.max(from.z, to.z) + extent;
    for (let z = Math.floor(Math.min(from.z, to.z) - extent); z <= bottom; z++) {
      for (let x = Math.floor(Math.min(from.x, to.x) - extent); x <= right; x++) {
        const u = x - from.x,
          v = z - from.z;
        const t = Math.max(0, Math.min(1, (u * dx + v * dz) / (length * length)));
        const distance = Math.sqrt((u - t * dx) ** 2 + (v - t * dz) ** 2);
        if (distance >= extent) continue;
        const d = length * t - from.flatRadius;
        const alpha = 0.5 * (smooth(d / ramp) + smooth((d - ramp - 2 * shelf) / ramp));
        this.paint(
          x,
          z,
          distance,
          from.elevation + alpha * (to.elevation - from.elevation),
          roadRadius,
          2,
        );
      }
    }
  }

  private paint(
    x: number,
    z: number,
    distance: number,
    height: number,
    radius: number,
    paved: number,
  ) {
    const i = this.index(x, z);
    const edge = distance - radius;
    if (edge < this.edges[i]!) {
      this.edges[i] = edge;
      this.heights[i] = height;
    }
    this.paving[i] = Math.max(
      this.paving[i]!,
      Math.max(0, Math.min(1.5, (paved - distance) / 2 + 0.5)),
    );
  }

  private sample(data: Float32Array, x: number, z: number, outside: number) {
    if (x < this.minX || x > this.maxX || z < this.minZ || z > this.maxZ) return outside;
    const a = Math.min(Math.floor(x), this.maxX - 1),
      b = Math.min(Math.floor(z), this.maxZ - 1);
    const i = this.index(a, b),
      u = x - a,
      v = z - b;
    const right = data[i + 1]!,
      bottom = data[i + this.width]!;
    // 렌더 타일의 대각선 (1,0)–(0,1)을 공유한다. 빗면에서도 메시와 발 높이가 일치한다.
    return u + v <= 1
      ? data[i]! * (1 - u - v) + right * u + bottom * v
      : data[i + this.width + 1]! * (u + v - 1) + right * (1 - v) + bottom * (1 - u);
  }

  getTerrainHeight(x: number, z: number) {
    return this.sample(this.heights, x, z, -23);
  }

  edgeDistance(x: number, z: number) {
    return this.sample(this.edges, x, z, skirt);
  }

  stoneRatio(x: number, z: number) {
    return this.sample(this.paving, x, z, 0);
  }

  walkable(x: number, z: number) {
    return this.edgeDistance(x, z) <= walkMargin;
  }
}
