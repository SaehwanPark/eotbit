import { mulberry32 } from '../shared/prng';
import { onRoute, type Graph, type Route, type Point } from './graph';
import { landingSpan } from './connections';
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
  readonly updraft: boolean;
}
export const crossingNames = {
  bridge: '끊긴 돌다리',
  causeway: '굽은 징검길',
  resonance: '울림길',
  fragile: '허물어지는 절터',
  steps: '바람 돌계단',
  floating: '뜬돌길',
  ledge: '벼랑길',
};
type CrossingKind = keyof typeof crossingNames;
export interface Crossing extends Point {
  readonly kind: CrossingKind;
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
    const boost = a.updraft && b.updraft ? windBoost : 1;
    const height = jumpHeight * boost ** 2;
    if (rise >= height) return false;
    // 상승한 쪽으로 건널 때가 가장 짧다. 양 끝에 발을 놓을 여유를 남긴다.
    const ticks = (flightTicks * boost * (1 + Math.sqrt(1 - rise / height))) / 2;
    const drift = a.kind === 'ferry' || b.kind === 'ferry' ? 0.66 : 0;
    const gap = Math.hypot(b.x - a.x, b.z - a.z) + drift - a.half - b.half + 0.8;
    return gap < (movement.walkSpeed * ticks) / 60 && Math.min(a.width, b.width) > 0.8;
  });
}

export function planCrossings(graph: Graph, terrain: Terrain, seed: number) {
  const stream = mulberry32(seed);
  const plans: Crossing[] = [];
  // 넓은 석교와 기류 계단을 먼저 익히고, 이후 두 구간의 순서는 시드로 고른다.
  const ferryFirst = (seed & 1) === 0;
  const midpoint = graph.main.find((s) => s.kind === 'midpoint')!;
  for (const route of graph.routes) {
    const { from, to } = route;
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    const shelf = landingSpan(length - from.flatRadius - to.flatRadius);
    // 새 징검길의 세부 배치가 다른 발판의 난수열을 밀어내지 않는다.
    const direct = from === graph.main[1] && to.kind === 'arena';
    const next = direct ? mulberry32(seed ^ 0x75208a41) : stream;
    let kind: CrossingKind, kinds: StoneKind[];
    const optional = to.kind === 'branch';
    if (from.kind === 'entrance') {
      kind = 'bridge';
      kinds = ['fixed', 'fixed', 'fixed', 'fixed', 'fixed'];
    } else if (direct) {
      kind = 'causeway';
      kinds = Array<StoneKind>(9).fill('fixed');
    } else if (optional) {
      if (from.id < midpoint.id) {
        kind = 'resonance';
        kinds = ['fixed', 'white', 'black', 'white', 'fixed'];
      } else {
        kind = 'fragile';
        kinds = ['fixed', 'fragile', 'white', 'black', 'fixed'];
      }
    } else if (to.kind === 'monolith') {
      kind = 'steps';
      kinds = Array<StoneKind>(shelf >= 23 ? 9 : 5).fill('fixed');
    } else if (ferryFirst ? from.kind === 'midpoint' : to.kind === 'threshold') {
      kind = 'floating';
      kinds =
        next() < 0.5
          ? ['fixed', 'lift', 'fixed', 'ferry', 'fixed', 'lift', 'fixed']
          : ['fixed', 'ferry', 'fixed', 'lift', 'fixed', 'ferry', 'fixed'];
    } else if (ferryFirst ? to.kind === 'threshold' : from.kind === 'midpoint') {
      kind = 'ledge';
      kinds = Array<StoneKind>(7).fill('fixed');
    } else continue;
    if (from.kind === 'midpoint' && shelf >= 22.3) kinds = [...kinds, ...kinds.slice(1)];
    const ux = (to.x - from.x) / length,
      uz = (to.z - from.z) / length;
    const step = kind === 'steps' ? 5.35 : 3.45;
    const extent = ((kinds.length - 1) * step) / 2;
    // 진입과 이탈 때 고정석과 비탈 사이에 턱이 생기지 않도록 끝까지 평지에 놓는다.
    const room = shelf - extent - 1.6;
    const shift = (next() * 2 - 1) * Math.max(0, Math.min(room, length * 0.014));
    const center = {
      ...onRoute(route, ((length + from.flatRadius - to.flatRadius) / 2 + shift) / length),
      ux,
      uz,
    };
    const sign = next() < 0.5 ? -1 : 1;
    const entry = offset(center, -extent, 0),
      exit = offset(center, extent, 0);
    const start = terrain.getTerrainHeight(entry.x, entry.z),
      end = terrain.getTerrainHeight(exit.x, exit.z);
    function layout(scale: number) {
      return kinds.map((stoneKind, i) => {
        const t = i / (kinds.length - 1),
          arch = Math.min(t, 1 - t) * 2;
        const along = i * step - extent;
        const edge = i === 0 || i === kinds.length - 1;
        const long = kinds.length >= 9;
        const bend = long && !edge ? Math.sin(2 * Math.PI * t) : arch;
        const side =
          sign * bend * scale * (kind === 'causeway' ? 2.1 : kind === 'ledge' ? 1.6 : 0.58);
        const rest = long && t === 0.5;
        return {
          ...offset(center, along, side),
          kind: stoneKind,
          updraft: kind === 'steps',
          // 평지와 같은 면에 겹쳐 깜빡이지 않게 석재 윗면을 6cm 드러낸다.
          y:
            start +
            0.06 +
            (end - start) * t +
            Math.abs(bend) * scale * (kind === 'steps' ? 1.42 : kind === 'causeway' ? 0.64 : 0.25),
          half: edge || rest ? 1.45 : kind === 'ledge' ? 1.26 : 1.16,
          width: edge ? 3.85 : kind === 'bridge' || rest ? 3.2 : kind === 'ledge' ? 1.05 : 1.68,
        };
      });
    }
    const name = crossingNames[kind];
    let stones = layout(0.72 + next() * 0.28);
    if (!feasible(stones)) stones = layout(0);
    if (!feasible(stones)) throw Error('도약 범위 밖의 구간 ' + name);
    plans.push({ ...center, kind, name, route, optional, extent, stones });
  }
  return plans;
}
