import {
  generatorVersion,
  stageId,
  onRoute,
  type Graph,
  type Point,
  type Site,
} from '../world/graph';
import { initialBuild, type Bosses, type Build } from './growth';

export const saveVersion = 1;
export const shrines = ['entrance', 'midpoint', 'threshold'] as const;
export type Shrine = (typeof shrines)[number];
export type Echo = Point & { readonly amount: number };
export interface Journey {
  readonly saveVersion: number;
  readonly generatorVersion: number;
  readonly stageId: number;
  readonly seed: number;
  readonly checkpoint: Shrine;
  readonly activated: readonly Shrine[];
  readonly bosses: Bosses;
  readonly build: Build;
  readonly echo: Echo | null;
  readonly kills: number;
  readonly resonance: number;
  readonly heals: number;
}

export function newJourney(seed: number): Journey {
  return {
    saveVersion,
    generatorVersion,
    stageId,
    seed,
    checkpoint: 'entrance',
    activated: ['entrance'],
    bosses: { monolith: false, eclipse: false },
    build: initialBuild,
    echo: null,
    kills: 0,
    resonance: 0,
    heals: 0,
  };
}

export function canRest(shrine: Shrine, bosses: Bosses) {
  return shrine === 'entrance' || bosses.monolith;
}

export function shrinePoint(graph: Graph, kind: Shrine): Point {
  const site = graph.sites.find((s) => s.kind === kind);
  if (!site) throw Error('비석이 없는 경로입니다.');
  return { x: site.x - 2.4, z: site.z + 3 };
}

// 문과 잔향 모두 휘어진 진입로의 중심선을 따른다.
export function bossDoor(graph: Graph, arena: Site, offset = 0) {
  const route = graph.routes.find((r) => r.to === arena);
  if (!route) throw Error('보스방 진입로를 찾지 못했습니다.');
  const length = Math.hypot(arena.x - route.from.x, arena.z - route.from.z);
  return onRoute(route, 1 - (arena.flatRadius + offset) / length);
}

export function echoAt(graph: Graph, x: number, z: number, amount: number): Echo | null {
  if (amount <= 0) return null;
  for (const route of graph.routes) {
    const site = route.to;
    if (site.kind !== 'monolith' && site.kind !== 'eclipse') continue;
    if (Math.hypot(site.x - x, site.z - z) > site.flatRadius) continue;
    return { ...bossDoor(graph, site, 2.5), amount };
  }
  return { x, z, amount };
}
