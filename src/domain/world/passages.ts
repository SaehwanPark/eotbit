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
    const color = arenas.find((s) => s.site === to)?.polarity ?? 'white';
    for (const [j, role] of roles.entries()) {
      if (!role) continue;
      const after = j === 1;
      const start = section && after ? center + section.extent + 1.45 : from.flatRadius;
      const end = section && !after ? center - section.extent - 1.45 : length - to.flatRadius;
      const width = end - start;
      const along = start + width * (!section && roles.length === 2 ? (after ? 0.72 : 0.28) : 0.5);
      const margin = Math.min(along - start, end - along);
      if (margin < 7.5) continue;
      const point = onRoute(route, along / length);
      const id = 200 + 2 * i + j;
      // 갈림길은 직선 거리로도 확인해 옆 통로의 추격권과 겹치지 않게 한다.
      const distance = (p: Site | Passage) =>
        Math.hypot(point.x - p.x, point.z - p.z) - p.flatRadius;
      const flatRadius = Math.min(
        13,
        margin - 3.5,
        ...graph.sites.map((s) => distance(s) - 3.5),
        ...posts.map((p) => distance(p.site) - 2),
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
        role,
        group: id,
        polarity: roles.length === 2 && !after ? opposite(color) : color,
      });
    }
  }
  return posts;
}
