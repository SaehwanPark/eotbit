import type { Polarity } from '../combat/polarity';
import { begin, type Rating } from './difficulty';
import type { Seal } from '../world/snow';
import {
  generatorVersion,
  stageId,
  onRoute,
  departure,
  type Graph,
  type Point,
  type Site,
} from '../world/graph';
import type { Chapter } from './episode';
import { equipCore, initialBuild, type Bosses, type Build, type Core } from './growth';

export const saveVersion = 2;
export const plainVersion = 6;
export const shrineHeals = 3;
export const shrines = ['entrance', 'midpoint', 'threshold'] as const;
export type Shrine = (typeof shrines)[number];
export type Echo = Point & {
  readonly stageId?: Chapter | undefined;
  readonly amount: number;
  readonly layer?: 'lower' | 'upper' | undefined;
};
export interface Visit {
  readonly generatorVersion: number;
  readonly stageId: Chapter;
  readonly introSeen: boolean;
  readonly seals?: readonly Seal[] | undefined;
  readonly mirror?: boolean | undefined;
  readonly night?: boolean | undefined;
  readonly lamp?: boolean | undefined;
  readonly checkpoint: Shrine;
  readonly activated: readonly Shrine[];
  readonly bosses: Bosses;
  readonly corridorClaimed: boolean;
  readonly shortcutOpen: boolean;
}
export interface Journey extends Visit {
  readonly rating: Rating;
  readonly saveVersion: number;
  readonly seed: number;
  readonly archive: readonly Visit[];
  readonly clears: number;
  readonly completions: number;
  readonly ending: boolean;
  readonly build: Build;
  readonly echo: Echo | null;

  readonly kills: number;
  readonly resonance: number;
  readonly heals: number;
}

export function highlandJourney(seed: number): Journey {
  return {
    saveVersion,
    rating: begin(),
    archive: [],
    introSeen: true,
    generatorVersion,
    stageId,
    seed,
    checkpoint: 'entrance',
    activated: ['entrance'],
    bosses: { monolith: false, eclipse: false },
    clears: 0,
    completions: 0,
    ending: false,
    build: initialBuild,
    echo: null,
    corridorClaimed: false,
    shortcutOpen: false,
    kills: 0,
    resonance: 0,
    heals: 0,
  };
}

export function newJourney(seed: number): Journey {
  return { ...highlandJourney(seed), introSeen: false, generatorVersion: plainVersion };
}

const allRewards: Bosses = { monolith: true, eclipse: true };

// 각 회차의 격파 상태와 이미 획득한 장비·다음 스테이지 해금을 구분한다.
export function unlocked(progress: Pick<Journey, 'bosses' | 'clears'>): Bosses {
  return progress.clears > 0 ? allRewards : progress.bosses;
}

type CoreProgress = Pick<Journey, 'stageId' | 'bosses' | 'clears' | 'archive' | 'completions'>;

// 재도전 시 지도의 해금과 달리 이전 완주에서 얻은 빛씨는 계속 보유한다.
export function ownedCores(data: CoreProgress): Core[] {
  const bosses = unlocked(data);
  const owned: Core[] = [];
  if (bosses.monolith) owned.push('guardian');
  if (bosses.eclipse) owned.push('afterimage');
  const visits = [data, ...data.archive];
  const prizes = ['tide', 'ember', 'frost', 'gold', 'star'] as const;
  prizes.forEach((core, index) => {
    if (data.completions || visits.some((s) => s.stageId === index + 2 && s.bosses.eclipse))
      owned.push(core);
  });
  if (data.completions) owned.push('dawn');
  return owned;
}

export function previewCoreChange(data: CoreProgress & Pick<Journey, 'build'>, slot: Polarity) {
  const owned = ownedCores(data);
  if (!owned.length) return null;
  const active = data.build.cores[slot];
  const core = owned[active === null ? 0 : owned.indexOf(active) + 1] ?? null;
  const next = equipCore(data.build, unlocked(data), slot, core);
  return next && { owned, next };
}

export function nextRun(progress: Journey): Journey {
  const fresh = newJourney(progress.seed);
  return {
    ...fresh,
    rating: begin(progress.rating.difficulty, progress.rating.best),
    clears: progress.clears,
    completions: progress.completions,
    kills: progress.kills,
    build: progress.build,
    resonance: progress.resonance,
    heals: progress.heals,
  };
}

export function canRest(shrine: Shrine, bosses: Bosses) {
  return shrine === 'entrance' || bosses.monolith;
}

export function shrinePoint(graph: Graph, kind: Shrine): Point {
  const site = graph.sites.find((s) => s.kind === kind);
  if (!site) throw Error('비석이 없는 경로입니다.');
  const { ux, uz } = departure(graph, site);
  // 갈림길에서 진행 방향의 왼쪽에 놓으면 들어오는 길을 막는다.
  const side =
    kind === 'midpoint' && graph.routes.some((r) => r.from === site && r.to.kind === 'branch')
      ? -2.4
      : 2.4;
  return { x: site.x - 3 * ux + side * uz, z: site.z - 3 * uz - side * ux };
}

// 비석과 반대편에 놓아 두 Q 상호작용의 범위를 분리한다.
export function spring(graph: Graph, kind: Shrine) {
  const site = graph.main.find((s) => s.kind === kind)!;
  const { ux, uz, yaw } = departure(graph, site);
  return { site, x: site.x + ux - 4.6 * uz, z: site.z + uz + 4.6 * ux, y: site.elevation, yaw };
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
