import { riftSite } from './rift';
import { skySite } from './sky';
import { snowGraph } from './snow';
import { locations } from '../progression/chapters';
import { mulberry32 } from '../shared/prng';
import { plainVersion } from '../progression/journey';
import { worldSeeds, type Graph, type SiteKind, type Site } from './graph';
import type { Highland } from './highland';
import { populate, decorate, type Spawn } from './placement';

const map: readonly [SiteKind, string, number, number, number][] = [
  ['entrance', '바람마루 들머리', 0, 0, 11],
  ['arena', '바람길', 0, -54, 17],
  ['branch', '풀빛 샛길', 48, -90, 16],
  ['arena', '옛 돌담', 0, -126, 18],
  ['monolith', '선돌지기의 문', 0, -192, 22],
  ['midpoint', '갈대 나루', 0, -246, 12],
  ['arena', '갈대밭', -38, -300, 18],
  ['branch', '선돌 군락', 38, -300, 18],
  ['arena', '해그림자 들판', 0, -354, 18],
  ['threshold', '해가림문', 0, -412, 11],
  ['eclipse', '바람마루 끝', 0, -470, 24],
];

function plainsGraph(seed: number, stage: number): Graph {
  const random = mulberry32(seed);
  const sites = map.map(([kind, name, x, z, flatRadius], id) => ({
    id,
    kind,
    name: locations[stage]?.[id] ?? name,
    x:
      stage === 3
        ? ([0, 0, 44, 0, -24, -24, -62, 14, -24, -24, -24][id] ?? 0)
        : x === 0
          ? 0
          : x + Math.round(random() * 8 - 4),
    z,
    elevation: stage === 2 ? ([0, 4, 8, 2, 0, 0, 5, 1, 3, 0, 0][id] ?? 0) : 0,
    flatRadius,
  }));
  if (stage === 6)
    sites.forEach((site, i) => {
      sites[i] = skySite(site);
    });
  if (stage === 7)
    sites.forEach((s, i) => {
      sites[i] = riftSite(s);
    });
  const main = sites.filter((s) => s.kind !== 'branch');
  const edges = [
    [1, 2],
    [2, 3],
    [5, 7],
    [7, 8],
  ] as const;
  const routes = [...main.slice(1).map((s, i) => [main[i]!.id, s.id] as const), ...edges].map(
    ([a, b]) => {
      const from = sites[a]!,
        to = sites[b]!;
      return { from, to, control: { x: (from.x + to.x) / 2, z: (from.z + to.z) / 2 } };
    },
  );
  return { sites, main, routes };
}

function plainsRole(s: Spawn<Site>): Spawn<Site> {
  if (s.site.id === 6) return { ...s, role: 'blade' };
  if (s.site.id === 7) return { ...s, role: 'gunner' };
  return s;
}

export function planPlains(masterSeed: number, stageId = 1, attempts = 19): Highland {
  const seeds = worldSeeds(masterSeed, stageId, plainVersion);
  const graph = stageId === 4 ? snowGraph() : plainsGraph(seeds.graph, stageId);
  const spawns = populate(graph, seeds.squads, false).map((s, index) => {
    if (stageId === 1) return plainsRole(s);
    // 뒷줄 사수 하나가 길을 막고, 앞줄은 흡수나 쳐내기에 필요한 탄과 돌격을 맡는다.
    if (stageId >= 3 && s.site.id !== 1 && s.site.kind === 'arena') {
      const slot = index % 3;
      const late = s.site.id >= 6;
      if (stageId === 7 && late && s.role === 'sentry') return { ...s, role: 'elite' as const };
      if (slot === 0 && (stageId >= 6 || (late && stageId >= 4)))
        return { ...s, role: 'sentry' as const };
      if (slot === 2 && late && (stageId >= 5 || s.role === 'sentry'))
        return { ...s, role: 'elite' as const };
      if (slot === 1 && s.role === 'blade' && stageId === 3) return { ...s, role: 'ram' as const };
    }
    if (stageId === 2 && s.site.id === 3 && s.x < 0) return { ...s, role: 'gunner' as const };
    return s;
  });
  return {
    masterSeed,
    stageId,
    generatorVersion: plainVersion,
    graph,
    spawns,
    terrainSeed: seeds.terrain,
    crossingSeed: seeds.terrain,
    terraces: [],
    props: decorate(graph, seeds.props, attempts).filter(
      (p) =>
        (stageId !== 6 || Math.hypot(p.x - graph.sites[10]!.x, p.z - graph.sites[10]!.z) > 26) &&
        (stageId !== 7 || p.z > -142 || p.z < -250 || Math.abs(p.x) > 6.2) &&
        (stageId !== 5 || p.x > 0 || (Math.abs(p.z) > 4 && Math.abs(p.z + 246) > 4)) &&
        (stageId !== 4 || p.z < -125) &&
        (!p.pillar ||
          graph.sites.some((s) => Math.hypot(p.x - s.x, p.z - s.z) <= s.flatRadius + 0.9)),
    ),
  };
}
