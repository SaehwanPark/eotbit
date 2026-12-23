import { mulberry32 } from '../shared/prng';

export const generatorVersion = 3;
export const stageId = 1;
export type Point = { readonly x: number; readonly z: number };
export type SiteKind =
  'entrance' | 'arena' | 'branch' | 'monolith' | 'midpoint' | 'threshold' | 'eclipse';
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
export function worldSeeds(masterSeed: number, stage = stageId, version = generatorVersion) {
  const next = mulberry32(
    masterSeed ^ Math.imul(stage, 0x9e3779b1) ^ Math.imul(version, 0x85ebca6b),
  );
  const seed = () => Math.floor(next() * 0x100000000);
  return { graph: seed(), terrain: seed(), props: seed(), squads: seed() };
}

export function generateGraph(seed: number): Graph {
  if (!Number.isInteger(seed)) throw new RangeError('경로 시드가 정수가 아닙니다.');
  const sites: Site[] = [],
    main: Site[] = [],
    routes: Route[] = [];
  function site(
    kind: SiteKind,
    name: string,
    x: number,
    z: number,
    elevation: number,
    flatRadius: number,
  ): Site {
    const node = { id: sites.length, kind, name, x, z, elevation, flatRadius };
    sites.push(node);
    if (kind !== 'branch') main.push(node);
    return node;
  }
  function connect(from: Site, to: Site, bend: number) {
    const dx = to.x - from.x,
      dz = to.z - from.z;
    const amount = bend / Math.hypot(dx, dz);
    routes.push({
      from,
      to,
      control: { x: (from.x + to.x) / 2 - dz * amount, z: (from.z + to.z) / 2 + dx * amount },
    });
  }

  // 외곽 능선에서 안쪽으로 두 바퀴 감아 오른다. 각 갈림길은 다음 전투장에서 합류한다.
  site('entrance', '바람마루 들머리', 0, 0, 0, 10);
  const meadow = site('arena', '바람길', 0, -104, 12, 17);
  const mist = site('branch', '안개너울', 66, -200, 21, 17);
  const ruins = site('arena', '다층 유적', 162, -147, 30, 18);
  site('monolith', '선돌지기의 문', 212, 31, 46, 22);
  site('midpoint', '구름다리', 86, 85, 53, 10);
  const cliff = site('arena', '메아리벼랑', 45, -46, 64, 17);
  const temple = site('branch', '바람 절터', 85, -101, 70, 17);
  const sky = site('arena', '공중 유적', 151, -47, 76, 18);
  site('threshold', '해가림문', 160, 35, 90, 10);
  site('eclipse', '바람마루 정상', 98, -6, 100, 24);
  for (let i = 1; i < main.length; i++) connect(main[i - 1]!, main[i]!, 0);
  for (const [a, b, c] of [
    [meadow, mist, ruins],
    [cliff, temple, sky],
  ] as const) {
    connect(a, b, 0);
    connect(b, c, 0);
  }
  return { sites, routes, main };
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
