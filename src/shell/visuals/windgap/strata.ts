import { BufferGeometry, Float32BufferAttribute } from 'three';
import type { Terrain } from '../../../domain/world/terrain';
import { mulberry32 } from '../../../domain/shared/prng';
import { beyond, type Fragment } from './remains';
import { turn } from './range';

type Point = { x: number; z: number };

// Wind cuts one face across the neighbouring shards. A convex outline
// keeps every source centre in the new stone, including narrow splinters.
function outline(points: Point[]) {
  function half(chain: Point[], p: Point) {
    while (chain.length > 1) {
      const a = chain.at(-2)!,
        b = chain.at(-1)!;
      if ((b.x - a.x) * (p.z - a.z) < (b.z - a.z) * (p.x - a.x)) break;
      chain.pop();
    }
    chain.push(p);
  }
  const up: Point[] = [],
    down: Point[] = [];
  points.sort((a, b) => a.x - b.x || a.z - b.z);
  for (const p of points) half(up, p);
  for (const p of points.reverse()) half(down, p);
  return up.slice(0, -1).concat(down.slice(0, -1));
}

class Strata {
  private xyz: number[] = [];
  private uv: number[] = [];
  private colors: number[] = [];
  private faces: number[] = [];
  private next = mulberry32(82607);

  // Two closed ends, a dark contact edge and a broken bevel. The crest
  // stays inside the footprint even at the tip of a leaning shelf.
  plate(points: Point[], base: number, top: number, bevel: number) {
    const edge = outline(points);
    const n = edge.length;
    const cx = edge.reduce((s, p) => s + p.x, 0) / n,
      cz = edge.reduce((s, p) => s + p.z, 0) / n;
    const tone = 0.71 + 0.33 * this.next();
    const vertex = (x: number, y: number, z: number, shade: number) => {
      const k = tone * shade;
      this.colors.push(0.48 * k, 0.53 * k, 0.59 * k);
      this.uv.push(x * 0.47 + y * 0.18, -z * 0.47 + y * 0.37);
      return this.xyz.push(x, y, z) / 3 - 1;
    };
    const lo = vertex(cx, base, cz, 0.24),
      hi = vertex(cx, top, cz, 1);
    for (const { x, z } of edge) {
      vertex(x, base, z, 0.31);
      vertex(x, top - bevel * (0.52 + 0.48 * this.next()), z, 0.72);
      vertex(cx + 0.83 * (x - cx), top - bevel * 0.18, cz + 0.83 * (z - cz), 1);
    }
    for (let i = 0; i < n; i++) {
      const a = hi + 1 + 3 * i,
        b = hi + 1 + 3 * ((i + 1) % n);
      this.faces.push(lo, b, a, hi, a + 2, b + 2);
      for (let j = 0; j < 2; j++)
        this.faces.push(a + j, b + j, a + j + 1, b + j, b + j + 1, a + j + 1);
    }
  }
  geometry() {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.xyz, 3));
    g.setAttribute('color', new Float32BufferAttribute(this.colors, 3));
    g.setAttribute('uv', new Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.faces);
    g.computeVertexNormals();
    return g;
  }
}

function flakes(terrain: Terrain, pieces: Fragment[], bed: Strata) {
  const grouped = new Map<string, Fragment[]>();
  const retained = new Set<Fragment>();
  for (const p of pieces) {
    const { x, z, radius, shape } = p;
    // Keep the lip and its complete rubble skirt, plus high pieces,
    // steps and all shadow casters. Only bind low fragments on level land.
    if (
      (shape !== 'Talus' && shape !== 'Chip') ||
      z < -143 ||
      z > 11 ||
      radius > 0.132 ||
      terrain.edgeDistance(x, z) > -0.65 ||
      p.y + p.height > 0.034 ||
      terrain.getTerrainHeight(x, z) !== 0
    ) {
      retained.add(p);
      continue;
    }
    const k = Math.floor((x - 0.34 * z) / 0.52) + ',' + Math.floor((z + 0.34 * x) / 0.23);
    if (!grouped.has(k)) grouped.set(k, []);
    grouped.get(k)!.push(p);
  }
  for (const group of grouped.values()) {
    const points: Point[] = [];
    let crest = -0.01;
    for (const p of group) {
      crest = Math.max(crest, p.y + p.height);
      for (let i = 0; i < 6; i++) {
        const a = p.yaw + (turn * i) / 6;
        const u = p.radius * 1.16 * Math.cos(a),
          v = p.radius * 0.71 * Math.sin(a);
        points.push({ x: p.x + u + 0.34 * v, z: p.z + v - 0.34 * u });
      }
    }
    bed.plate(points, -0.071, crest, 0.014);
  }
  return retained;
}

// Stronger on the western, exposed bank. Leave a notch at the first
// court and an open view along both legs of the eastern fork.
function shelves(terrain: Terrain, bed: Strata) {
  const next = mulberry32(912317);
  for (const [x, z, r, cap] of [
    [-18, -17, 5.7, 3.6],
    [-14, -33, 3.6, 1.1],
    [-25, -45, 4.7, 1.9],
    [-28, -62, 6.2, 4.9],
    [-21, -70, 5.8, 3.4],
    [-14, -85, 4.9, 2.6],
    [-23, -96, 7.8, 6.1],
    [-28, -119, 5.1, 1.6],
    [-31, -132, 7.4, 4.3],
    [21, -23, 6.2, 1.9],
    [25, -39, 5.5, 3.7],
    [30, -52, 5, 1.3],
    [16, -88, 4.7, 1.6],
    [18, -93, 4.8, 2.3],
    [29, -130, 5.6, 2.4],
  ] as const) {
    if (!beyond(terrain, x, z, r)) continue;
    let base = -42;
    for (let j = 0; j < 6; j++) {
      const top = cap - (5 - j) * r * 0.317;
      const points: Point[] = [];
      const inset = 0.99 - 0.064 * j;
      for (let i = 0; i < 11; i++) {
        const a = ((i + 0.38 * next()) * turn) / 11;
        const d = r * inset * (0.72 + 0.28 * next());
        points.push({ x: x + 0.78 * d * Math.cos(a), z: z + d * Math.sin(a) });
      }
      bed.plate(points, base, top, r * (0.068 + 0.091 * next()));
      base = top - r * 0.12;
    }
  }
}

export function strata(terrain: Terrain, pieces: Fragment[]) {
  const bed = new Strata();
  const retained = flakes(terrain, pieces, bed);
  shelves(terrain, bed);
  return { retained, geometry: bed.geometry() };
}
