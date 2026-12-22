import { mulberry32 } from '../shared/prng';
import { onRoute, type Graph, type Route, type Point } from './graph';
import type { Terrain } from './terrain';
import type { Polarity } from '../combat/polarity';
import { movement } from '../combat/constants';

export const jumpHeight = 1.5,
  flightTicks = 42,
  airControl = 0.65;
export const windBoost = 1.65;
export type StoneKind = 'fixed' | 'lift' | 'ferry' | 'fragile' | Polarity;
export interface Stone extends Point {
  readonly y: number;
  readonly half: number;
  readonly width: number;
  readonly kind: StoneKind;
}
export interface Crossing extends Point {
  readonly name: string;
  readonly optional: boolean;
  readonly route: Route;
  readonly ux: number;
  readonly uz: number;
  readonly extent: number;
  readonly stones: readonly Stone[];
}

export function offset(c: Point & { ux: number; uz: number }, along: number, side: number) {
  return { x: c.x + along * c.ux - side * c.uz, z: c.z + along * c.uz + side * c.ux };
}
export function coordinates(c: Point & { ux: number; uz: number }, p: Point) {
  const dx = p.x - c.x,
    dz = p.z - c.z;
  return { along: dx * c.ux + dz * c.uz, side: dz * c.ux - dx * c.uz };
}

export function stoneAt(c: Crossing, s: Stone, tick: number): Stone {
  if (s.kind === 'lift') return { ...s, y: s.y + 0.32 * Math.sin((tick * Math.PI) / 120) };
  if (s.kind === 'ferry') {
    const side = 0.66 * Math.sin((tick * Math.PI) / 120);
    return { ...s, x: s.x - c.uz * side, z: s.z + c.ux * side };
  }
  return s;
}

export function feasible(stones: readonly Stone[]) {
  return stones.every((b, i) => {
    if (i === 0) return true;
    const a = stones[i - 1]!;
    const rise = Math.abs(b.y - a.y) + (a.kind === 'lift' || b.kind === 'lift' ? 0.32 : 0);
    if (rise >= jumpHeight) return false;
    // 상승한 쪽으로 건널 때가 가장 짧다. 양 끝에 발을 놓을 여유를 남긴다.
    const ticks = (flightTicks * (1 + Math.sqrt(1 - rise / jumpHeight))) / 2;
    const drift = a.kind === 'ferry' || b.kind === 'ferry' ? 0.66 : 0;
    const gap = Math.hypot(b.x - a.x, b.z - a.z) + drift - a.half - b.half + 0.8;
    return gap < (movement.walkSpeed * ticks) / 60 && Math.min(a.width, b.width) > 0.8;
  });
}

export function planCrossings(graph: Graph, terrain: Terrain, seed: number) {
  const next = mulberry32(seed);
  const plans: Crossing[] = [];
  // 첫 도약과 파수꾼 전 계단은 고정하고, 이후 두 구간의 순서는 시드로 고른다.
  const ferryFirst = (seed & 1) === 0;
  const midpoint = graph.main.find((s) => s.kind === 'midpoint')!;
  for (const route of graph.routes) {
    const { from, to } = route;
    let name: string, kinds: StoneKind[];
    const optional = to.kind === 'branch';
    if (from.kind === 'entrance') {
      name = '붕괴한 석교';
      kinds = ['fixed', 'fixed', 'fixed'];
    } else if (optional) {
      if (from.id < midpoint.id) {
        name = '공명 회랑';
        kinds = ['fixed', 'white', 'black', 'white', 'fixed'];
      } else {
        name = '무너지는 사원';
        kinds = ['fixed', 'fragile', 'fixed', 'fragile', 'fixed'];
      }
    } else if (to.kind === 'monolith') {
      name = '계단식 유적';
      kinds = ['fixed', 'fixed', 'fixed', 'fixed', 'fixed'];
    } else if (ferryFirst ? from.kind === 'midpoint' : to.kind === 'threshold') {
      name = '부유석 회랑';
      kinds =
        next() < 0.5
          ? ['fixed', 'lift', 'fixed', 'ferry', 'fixed']
          : ['fixed', 'ferry', 'fixed', 'lift', 'fixed'];
    } else if (ferryFirst ? to.kind === 'threshold' : from.kind === 'midpoint') {
      name = '절벽 잔도';
      kinds = ['fixed', 'fixed', 'fixed', 'fixed'];
    } else continue;
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    const ux = (to.x - from.x) / length,
      uz = (to.z - from.z) / length;
    const center = {
      ...onRoute(
        route,
        (length + from.flatRadius - to.flatRadius) / 2 / length + (next() - 0.5) * 0.028,
      ),
      ux,
      uz,
    };
    const sign = next() < 0.5 ? -1 : 1;
    const step = name === '절벽 잔도' ? 2.4 : 3.45;
    const extent = ((kinds.length - 1) * step) / 2;
    const entry = offset(center, -extent, 0),
      exit = offset(center, extent, 0);
    const start = terrain.getTerrainHeight(entry.x, entry.z),
      end = terrain.getTerrainHeight(exit.x, exit.z);
    function layout(scale: number) {
      return kinds.map((kind, i) => {
        const t = i / (kinds.length - 1),
          arch = Math.min(t, 1 - t) * 2;
        const along = i * step - extent;
        const edge = i === 0 || i === kinds.length - 1;
        const side = sign * arch * scale * (name === '절벽 잔도' ? 1.6 : 0.58);
        return {
          ...offset(center, along, side),
          kind,
          y: start + (end - start) * t + arch * scale * (name === '계단식 유적' ? 1.42 : 0.25),
          half: edge ? 1.45 : name === '절벽 잔도' ? 1.26 : 1.16,
          width: edge ? 3.85 : name === '붕괴한 석교' ? 3.2 : name === '절벽 잔도' ? 1.05 : 1.68,
        };
      });
    }
    let stones = layout(0.72 + next() * 0.28);
    if (!feasible(stones)) stones = layout(0);
    if (!feasible(stones)) throw Error('도약 범위 밖의 구간 ' + name);
    plans.push({ ...center, name, route, optional, extent, stones });
  }
  return plans;
}
