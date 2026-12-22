import { opposite, type Polarity } from '../combat/polarity';
import { mulberry32 } from '../shared/prng';
import { entityId, type EntityId } from '../shared/units';
import { onRoute, type Graph, type Point, type Site } from './graph';

export type Role = 'ram' | 'gunner' | 'sentry' | 'elite';
export interface Spawn extends Point {
  readonly id: EntityId;
  readonly site: Site;
  readonly role: Role;
  readonly polarity: Polarity;
  readonly group: number;
}
export interface Prop extends Point {
  readonly radius: number;
  readonly height: number;
  readonly yaw: number;
  readonly pillar: boolean;
}
type Trio = readonly [Role, Role, Role];
const groups: readonly Trio[] = [
  ['gunner', 'ram', 'gunner'],
  ['sentry', 'gunner', 'sentry'],
  ['gunner', 'elite', 'ram'],
];
export const leashMargin = 16;

export function populate(graph: Graph, seed: number) {
  const next = mulberry32(seed);
  const spawns: Spawn[] = [];
  let group = 0;
  for (const site of graph.sites) {
    if (site.kind !== 'arena' && site.kind !== 'branch') continue;
    const first = site === graph.main[1];
    const later = site.z < graph.main.find((s) => s.kind === 'monolith')!.z;
    const heading = first ? 0 : next() * 2 * Math.PI;
    const leading: Polarity = first || next() < 0.5 ? 'white' : 'black';
    // 양쪽 각도를 50도 폭 안에 가둬 가장 가까운 두 적도 130도 이상 떨어진다.
    const trios = first
      ? [1, 0]
      : site.kind === 'branch'
        ? [1, 0]
        : [1 + Math.floor(next() * (later ? 3 : 2)), 1 + Math.floor(next() * 2)];
    for (let side = 0; side < 2; side++) {
      const polarity = side === 0 ? leading : opposite(leading);
      for (let row = 0; row < trios[side]!; row++) {
        group++;
        const elite = site.kind === 'branch' || row === 2;
        const template = groups[elite ? 2 : first ? 0 : Math.floor(next() * 2)]!;
        for (let index = 0; index < 3; index++) {
          const radial = site.flatRadius * (0.36 + row * 0.18);
          const angle = heading + side * Math.PI + (index - 1) * (0.38 + next() * 0.05);
          spawns.push({
            site,
            group,
            polarity,
            role: template[index]!,
            id: entityId(spawns.length + 10),
            x: site.x + radial * Math.sin(angle),
            z: site.z - radial * Math.cos(angle),
          });
        }
      }
    }
  }
  return spawns;
}

export interface Segment {
  readonly a: Point;
  readonly b: Point;
  readonly lengthSquared: number;
}
export function routeSegments(graph: Graph): Segment[] {
  return graph.routes.flatMap((route) => {
    const segments: Segment[] = [];
    let a: Point = route.from;
    for (let j = 1; j <= 16; j++) {
      const b = onRoute(route, j / 16);
      segments.push({ a, b, lengthSquared: (a.x - b.x) ** 2 + (a.z - b.z) ** 2 });
      a = b;
    }
    return segments;
  });
}

export function distanceToRoad(x: number, z: number, segments: readonly Segment[]) {
  let min = Infinity;
  for (const { a, b, lengthSquared } of segments) {
    const dx = b.x - a.x,
      dz = b.z - a.z;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / lengthSquared));
    min = Math.min(min, (x - a.x - t * dx) ** 2 + (z - a.z - t * dz) ** 2);
  }
  return Math.sqrt(min);
}

export function decorate(graph: Graph, seed: number, attempts = 19) {
  const next = mulberry32(seed);
  const props: Prop[] = [];
  const segments = routeSegments(graph);
  for (const site of graph.sites) {
    for (let i = 0; i < attempts; i++) {
      const pillar = next() < 0.32;
      const radius = pillar ? 0.82 : 0.48 + next() * 1.1;
      const angle = next() * Math.PI * 2;
      const r = site.flatRadius * (0.85 + 0.35 * next()) + radius;
      const x = site.x + Math.sin(angle) * r,
        z = site.z + Math.cos(angle) * r;
      // 추가 여유 0.5m로 곡선 근사 오차와 플레이어 반경까지 비운다.
      if (distanceToRoad(x, z, segments) < 3 + radius) continue;
      if (props.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < (radius + p.radius + 0.3) ** 2))
        continue;
      props.push({
        x,
        z,
        radius,
        height: pillar ? 2.5 + next() * 5 : radius * (0.8 + next() * 0.8),
        yaw: next() * Math.PI,
        pillar,
      });
    }
  }
  return props;
}
