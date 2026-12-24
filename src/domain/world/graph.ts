import { conflict, type Rejection } from './connections';
import { mulberry32 } from '../shared/prng';

export const generatorVersion = 5;
// 5판은 사수와 발판만 다시 놓는다. 4판과 같은 능선과 난수열을 쓴다.
const graphStream = 4;
export const referenceSeed = 2026;
export const stageId = 1;
export type Point = { readonly x: number; readonly z: number };
export type SiteKind =
  'entrance' | 'ruin' | 'arena' | 'branch' | 'monolith' | 'midpoint' | 'threshold' | 'eclipse';
export interface Site extends Point {
  readonly id: number;
  readonly kind: SiteKind;
  readonly name: string;
  readonly elevation: number;
  readonly flatRadius: number;
}
export interface Route {
  readonly from: Site;
  readonly to: Site;
  readonly control: Point;
}
export interface Graph {
  readonly sites: readonly Site[];
  readonly routes: readonly Route[];
  readonly main: readonly Site[];
}

// 생성기 버전과 스테이지가 같으면 한 계층에서 난수를 더 써도 다른 계층은 그대로다.
export function worldSeeds(masterSeed: number, stage = stageId, version = graphStream) {
  const next = mulberry32(
    masterSeed ^ Math.imul(stage, 0x9e3779b1) ^ Math.imul(version, 0x85ebca6b),
  );
  const seed = () => Math.floor(next() * 0x100000000);
  return { graph: seed(), terrain: seed(), props: seed(), squads: seed() };
}

// 검증한 기준 배치에서 분기 앞뒤의 전투장과 관문 순서를 가져온다.
const template: readonly [SiteKind, string, number, number, number, number][] = [
  ['entrance', '바람마루 들머리', 0, 0, 0, 10],
  ['arena', '바람길', 0, -104, 12, 17],
  ['branch', '안개너울', 66, -200, 21, 17],
  ['arena', '다층 유적', 162, -147, 30, 18],
  ['monolith', '선돌지기의 문', 212, 31, 46, 22],
  ['midpoint', '구름다리', 86, 85, 53, 10],
  ['arena', '메아리벼랑', 45, -46, 64, 17],
  ['branch', '바람 절터', 85, -101, 70, 17],
  ['arena', '공중 유적', 151, -47, 76, 18],
  ['threshold', '해가림문', 160, 35, 90, 10],
  ['eclipse', '바람마루 정상', 98, -6, 100, 24],
];

function connect(sites: readonly Site[]): Graph {
  const main = sites.filter((s) => s.kind !== 'branch');
  const routes: Route[] = [];
  function link(from: Site, to: Site) {
    routes.push({ from, to, control: { x: (from.x + to.x) / 2, z: (from.z + to.z) / 2 } });
  }
  for (let i = 1; i < main.length; i++) link(main[i - 1]!, main[i]!);
  for (const site of sites) {
    if (site.kind !== 'branch') continue;
    link(sites[site.id - 1]!, site);
    link(site, sites[site.id + 1]!);
  }
  return { sites, routes, main };
}

export function generateGraph(seed: number, reject?: (r: Rejection) => void): Graph {
  if (!Number.isInteger(seed)) throw new RangeError('경로 시드가 정수가 아닙니다.');
  const sites = template.map(([kind, name, x, z, elevation, flatRadius], id) => ({
    id,
    kind,
    name,
    x,
    z,
    elevation,
    flatRadius,
  }));
  // 기본 회차는 손으로 검증한 경로다. 같은 시드의 3판 저장 좌표도 그대로 쓴다.
  if (seed === worldSeeds(referenceSeed).graph) return connect(sites);
  const summit = sites.at(-1)!;
  for (const site of sites.slice(2, -1)) {
    const next = mulberry32(seed ^ Math.imul(site.id, 0x27d4eb2d));
    const dx = site.x - summit.x,
      dz = site.z - summit.z;
    // 독립된 후보 세 개를 좁혀 가며 검사한다. 모두 실패하면 직전의 검증된 연결을 유지한다.
    for (const scale of [1, 0.5, 0.25]) {
      const angle = Math.atan2(dz, dx) + (next() - 0.5) * 0.26 * scale;
      const radius = Math.hypot(dx, dz) + (next() - 0.5) * 20 * scale;
      sites[site.id] = {
        ...site,
        x: summit.x + Math.round(radius * Math.cos(angle)),
        z: summit.z + Math.round(radius * Math.sin(angle)),
        elevation: site.elevation + Math.round((next() - 0.5) * 4 * scale),
      };
      const error = conflict(connect(sites), site.id);
      if (!error) break;
      reject?.(error);
      sites[site.id] = site;
    }
  }
  return connect(sites);
}

// 관문과 비석을 잇는 길의 진행 방향을 공유한다.
export function departure(graph: Graph, site: Site) {
  const next = graph.routes.find((r) => r.from === site && r.to.kind !== 'branch')!.control;
  const yaw = Math.atan2(next.x - site.x, site.z - next.z);
  return { yaw, ux: Math.sin(yaw), uz: -Math.cos(yaw) };
}

export function onRoute({ from, control, to }: Route, t: number): Point {
  const a = (1 - t) * (1 - t),
    b = 2 * t * (1 - t),
    c = t * t;
  return { x: from.x * a + control.x * b + to.x * c, z: from.z * a + control.z * b + to.z * c };
}
