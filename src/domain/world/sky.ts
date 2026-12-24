import { offset, feasible, type Crossing, type StoneKind } from './crossings';
import { onRoute, type Route, type Site } from './graph';
import type { Terrain } from './terrain';

const spiral = [
  [0, 0, 0],
  [0, -78, 6],
  [-53, -120, 4],
  [0, -162, 12],
  [0, -306, 24],
  [0, -372, 31],
  [122, -372, 42],
  [67, -310, 38],
  [130, -58, 57],
  [54, -32, 64],
  [54, -131, 74],
] as const;

export function skySite(site: Site) {
  const [x, z, elevation] = spiral[site.id]!;
  return { ...site, x, z, elevation };
}

export function skyPass(
  route: Route,
  terrain: Terrain,
  kind: Crossing['kind'],
  kinds: StoneKind[],
  name: string,
): Crossing {
  const { from, to } = route;
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  const step = kind === 'steps' ? 5.35 : 3.45;
  const extent = (step * (kinds.length - 1)) / 2;
  const center = {
    ...onRoute(route, (length + from.flatRadius - to.flatRadius) / (2 * length)),
    ux: (to.x - from.x) / length,
    uz: (to.z - from.z) / length,
  };
  const stones = kinds.map((kindOfStone, index) => {
    const p = offset(center, step * index - extent, 0);
    const edge = index === 0 || index === kinds.length - 1;
    return {
      ...p,
      kind: kindOfStone,
      updraft: kind === 'steps',
      y: terrain.getTerrainHeight(p.x, p.z) + 0.06,
      half: edge ? 1.45 : 1.24,
      width: edge ? 4 : kindOfStone === 'fixed' ? 3 : 1.95,
    };
  });
  if (!feasible(stones)) throw Error(name + ' 도약 거리');
  return {
    ...center,
    route,
    kind,
    name,
    extent,
    stones,
    optional: to.kind === 'branch' || from.kind === 'branch',
  };
}

export function skyCrossings(routes: readonly Route[], terrain: Terrain) {
  const sections: Crossing[] = [];
  for (const r of routes) {
    const add = (kind: Crossing['kind'], kinds: StoneKind[], name: string) =>
      sections.push(skyPass(r, terrain, kind, kinds, name));
    if (r.from.id === 0)
      add('floating', ['fixed', 'ferry', 'fixed', 'ferry', 'fixed'], '첫 부유석');
    if (r.from.id === 1 && r.to.id === 3)
      add('floating', ['fixed', 'lift', 'ferry', 'fixed', 'ferry', 'lift', 'fixed'], '부유석 회랑');
    if (r.to.id === 4) add('steps', Array<StoneKind>(9).fill('fixed'), '돌풍계단');
    if (r.from.id === 5 && r.to.id === 6)
      add(
        'fragile',
        ['fixed', 'fragile', 'fragile', 'fixed', 'fragile', 'fragile', 'fixed'],
        '무너지는 석판',
      );
    if (r.from.id === 5 && r.to.id === 7)
      add('resonance', ['fixed', 'white', 'black', 'white', 'fixed'], '별의 무덤');
    if (r.to.id === 8)
      add('bridge', ['fixed', 'white', 'black', 'fixed', 'black', 'white', 'fixed'], '극성 다리');
  }
  return sections;
}

export function gust(tick: number) {
  const age = tick % 300;
  return {
    age,
    direction: tick % 600 < 300 ? 1 : -1,
    warning: age >= 168 && age < 228,
    gusting: age >= 228 && age < 264,
  };
}

// 하층은 입구 바람샘에서만 3.2m 위 첫 고정석으로 돌아올 수 있다.
export function ruin(c: Crossing) {
  const y = c.stones[0]!.y - 3.2;
  return { y, half: c.extent - 0.38, width: 4.3, vent: offset(c, -c.extent + 1.16, 0) };
}
