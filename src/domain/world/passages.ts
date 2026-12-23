import { entityId } from '../shared/units';
import { opposite } from '../combat/polarity';
import type { Crossing } from './crossings';
import { onRoute, type Graph, type Route, type Site } from './graph';
import type { Role, Spawn } from './placement';
import type { Terrain } from './terrain';

// 길의 양끝을 따로 취급한다. 발판 중심을 가로질러 다른 쪽까지 쫓지 않는다.
const guards: Record<string, readonly [Role, Role?]> = {
  '1-3': ['blade', 'gunner'],
  '1-2': ['beast'],
  '2-3': ['sentry'],
  '3-4': ['ram', 'blade'],
  '5-6': ['sentry', 'beast'],
  '6-8': ['gunner', 'gunner'],
  '7-8': ['gunner', 'ram'],
  '8-9': ['sentry'],
};

export interface Passage extends Omit<Site, 'kind'> {
  readonly kind: 'passage';
  readonly route: Route;
  readonly after: boolean;
}

// 동수인 혼성 편성에는 주력 하나를 강제로 지정하지 않는다.
export function primaryRole(squad: readonly Spawn[]) {
  const counts = new Map<Role, number>();
  for (const { role } of squad) counts.set(role, (counts.get(role) ?? 0) + 1);
  const [first, second] = [...counts].sort((a, b) => b[1] - a[1]);
  return first && first[1] !== second?.[1] ? first[0] : null;
}

export function passages(
  graph: Graph,
  terrain: Terrain,
  sections: readonly Crossing[],
  arenas: readonly Spawn[],
) {
  const posts: Spawn<Passage>[] = [];
  for (const [i, route] of graph.routes.entries()) {
    const { from, to } = route;
    const roles = guards[from.id + '-' + to.id];
    if (!roles) continue;
    const section = sections.find((c) => c.route === route);
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    const center = section ? Math.hypot(section.x - from.x, section.z - from.z) : length / 2;
    // 석단 사수를 잡으러 가기 전 먼저 상대할 수 있는 적과 색을 잇는다.
    const next = arenas
      .filter((s) => s.site === to && s.role !== 'gunner')
      .sort(
        (a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z),
      )[0];
    const color = next?.polarity ?? 'white';
    // 메아리벼랑과 공중 유적 모두 사수 위주라면 먼저 만나는 쪽에 검병을 둔다.
    let varyGunners =
      roles.every((role) => role === 'gunner') &&
      [from, to].every((site) => primaryRole(arenas.filter((s) => s.site === site)) === 'gunner');
    for (const [j, role] of roles.entries()) {
      if (!role) continue;
      const after = j === 1;
      const start = section && after ? center + section.extent + 1.45 : from.flatRadius;
      const end = section && !after ? center - section.extent - 1.45 : length - to.flatRadius;
      const width = end - start;
      const along = start + width * (!section && roles.length === 2 ? (after ? 0.72 : 0.28) : 0.5);
      const margin = Math.min(along - start, end - along);
      if (margin < 10.5) continue;
      const point = onRoute(route, along / length);
      const id = 200 + 2 * i + j;
      // 갈림길은 직선 거리로도 확인해 옆 통로의 추격권과 겹치지 않게 한다.
      const distance = (p: Site | Passage) =>
        Math.hypot(point.x - p.x, point.z - p.z) - p.flatRadius;
      const flatRadius = Math.min(
        13,
        margin - 6.5,
        ...graph.sites.map((s) => distance(s) - 6.5),
        ...posts.map((p) => distance(p.site) - 4),
      );
      if (flatRadius < 4) continue;
      const site: Passage = {
        ...point,
        id,
        kind: 'passage',
        route,
        after,
        name: from.name + ' → ' + to.name,
        flatRadius,
        elevation: terrain.getTerrainHeight(point.x, point.z),
      };
      posts.push({
        ...point,
        id: entityId(id),
        site,
        role: varyGunners ? 'blade' : role,
        group: id,
        polarity: roles.length === 2 && !after ? opposite(color) : color,
      });
      varyGunners = false;
    }
  }
  return posts;
}
