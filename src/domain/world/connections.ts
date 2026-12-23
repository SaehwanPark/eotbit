import type { Graph, Point, Route } from './graph';

export const roadRadius = 4;
export const walkMargin = 1.15;
// 양쪽 경사로에 거리의 절반 이상을 남긴다.
export function landingSpan(span: number) {
  return Math.min(25, span / 4, Math.max(14, span / 2 - 20));
}

export interface Rejection {
  readonly site: number;
  readonly from: number;
  readonly to: number;
  readonly reason: string;
}

function distance(p: Point, { from, to }: Route) {
  const dx = to.x - from.x,
    dz = to.z - from.z;
  const x = p.x - from.x,
    z = p.z - from.z;
  const t = Math.min(1, Math.max(0, (x * dx + z * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - dx * t, z - dz * t);
}

function side({ from, to }: Route, p: Point) {
  return (to.x - from.x) * (p.z - from.z) - (to.z - from.z) * (p.x - from.x);
}

// 직선 도로의 폭, 가장자리 판정 여유, 평탄부와 경사로를 실제 지형을 찍기 전에 검사한다.
export function conflict(graph: Graph, site: number): Rejection | null {
  for (const route of graph.routes) {
    const { from, to } = route;
    const fail = (reason: string) => ({ site, from: from.id, to: to.id, reason });
    const span = Math.hypot(from.x - to.x, from.z - to.z) - from.flatRadius - to.flatRadius;
    const rise = to.elevation - from.elevation;
    const shelf = landingSpan(span);
    // 가장 긴 기류 계단과 뜬돌길, 짧은 곁길 모두 끝의 1.45m 고정석까지 받친다.
    const half =
      from === graph.main[1] && to.kind === 'arena'
        ? 15.4
        : to.kind === 'monolith'
          ? 12.3
          : to.kind === 'threshold' || from.kind === 'midpoint'
            ? 12
            : to.kind === 'branch' || from.kind === 'entrance'
              ? 8.5
              : 0;
    if (shelf < half) return fail('발판 평탄부');
    if (rise <= 0 || 0.75 * rise > 0.9 * (span / 2 - shelf)) return fail('경사로');
    for (const other of graph.sites) {
      if (other === from || other === to) continue;
      const gap = distance(other, route) - other.flatRadius - roadRadius;
      // 큰 낙차는 아래층에 착지할 수 있게 열어 두되 격자 위의 보행면은 분리한다.
      const drop = Math.max(from.elevation - other.elevation, other.elevation - to.elevation);
      if (gap < (drop > 12 ? 2.6 : 10)) return fail('다른 구역 ' + other.id);
    }
    for (const other of graph.routes) {
      if (other === route) continue;
      const common = [from, to].find((p) => p === other.from || p === other.to);
      if (common) {
        const a = from === common ? to : from;
        const b = other.from === common ? other.to : other.from;
        const theta =
          Math.atan2(a.x - common.x, a.z - common.z) - Math.atan2(b.x - common.x, b.z - common.z);
        if (Math.cos(theta) > Math.cos(Math.PI / 5)) return fail('갈림길 각도');
      } else if (
        side(route, other.from) * side(route, other.to) < 0 &&
        side(other, from) * side(other, to) < 0
      )
        return fail('도로 교차');
    }
  }
  for (const a of graph.sites)
    for (const b of graph.sites) {
      if (a.id >= b.id) continue;
      if (Math.hypot(a.x - b.x, a.z - b.z) < a.flatRadius + b.flatRadius + 12)
        return { site, from: a.id, to: b.id, reason: '전투장 간격' };
    }
  return null;
}
