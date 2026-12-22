import { mulberry32 } from '../shared/prng';

export const generatorVersion = 2;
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
  const next = mulberry32(seed);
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
  let last = site('entrance', '바람마루 들머리', 0, 0, 0, 10);
  function advance(kind: SiteKind, name: string, radius: number, spacing: number) {
    const first = last.kind === 'entrance';
    const x = first ? 0 : Math.round((next() - 0.5) * 26);
    const elevation = last.elevation + (first ? 0 : Math.floor(next() * 6) - 1);
    const node = site(kind, name, x, last.z - spacing, elevation, radius);
    connect(last, node, first ? 0 : (next() - 0.5) * 10);
    last = node;
    return node;
  }

  function stretch(names: readonly [string, string, string], spurName: string) {
    const count = next() < 0.5 ? 2 : 3;
    const a = advance('arena', names[0], 17, main.length === 1 ? 50 : 67);
    const side = next() < 0.5 ? -1 : 1;
    const spur = site(
      'branch',
      spurName,
      a.x + side * (64 + Math.round(next() * 8)),
      a.z - 34,
      a.elevation + 2,
      17,
    );
    const b = advance('arena', names[1], 18, 70);
    connect(a, spur, side * 4);
    connect(spur, b, -side * 4);
    if (count === 3) advance('arena', names[2], 18, 70);
  }

  stretch(['바람길', '벼랑 위 풀밭', '갈라진 돌문'], '안개너울');
  advance('monolith', '선돌지기의 문', 22, 74);
  advance('midpoint', '구름다리', 10, 50);
  stretch(['잿빛 등성이', '바람터', '동틀녘 고개'], '메아리벼랑');
  advance('threshold', '해가림문', 10, 58);
  advance('eclipse', '바람마루 끝', 24, 50);
  return { sites, routes, main };
}

export function onRoute({ from, control, to }: Route, t: number): Point {
  const a = (1 - t) * (1 - t),
    b = 2 * t * (1 - t),
    c = t * t;
  return { x: from.x * a + control.x * b + to.x * c, z: from.z * a + control.z * b + to.z * c };
}
