import type { Polarity } from '../combat/polarity';
import { locations } from '../progression/chapters';
import type { Graph, Point, Site, SiteKind } from './graph';

export const seals = ['reflection', 'switch', 'chime'] as const;
export type Seal = (typeof seals)[number];
export const sealSites: Record<Seal, number> = { reflection: 2, switch: 6, chime: 7 };
export const mural: readonly Polarity[] = ['white', 'black', 'white'];
export const mirrors = [
  { x: -70, z: -49 },
  { x: -81, z: -49 },
] as const;
export const handle = { x: -62, z: -54 },
  receiver = { x: -81, z: -61 },
  sun = { x: -70, z: -41 };
export const shrine = { x: 0, z: 62 },
  farStone = { x: 83, z: -54 };

export function lightPath(turns: readonly number[]): Point[] {
  const [a, b] = mirrors;
  if (turns[0]! % 2 === 0) return [sun, a, { x: -62, z: a.z }];
  return [sun, a, b, turns[1]! % 2 === 0 ? { x: b.x, z: -40 } : receiver];
}
export function nextNote(index: number, color: Polarity) {
  return mural[index] === color ? index + 1 : 0;
}

export function bridgeColor(x: number): Polarity | null {
  if (x > 42 && x < 57) return 'white';
  if (x > 63 && x < 78) return 'black';
  return null;
}

export function snowGraph(): Graph {
  const map: readonly [SiteKind, number, number, number][] = [
    ['entrance', 0, 0, 13],
    ['arena', 0, -160, 18],
    ['ruin', -74, -54, 19],
    ['arena', 0, -219, 18],
    ['monolith', 0, -54, 24],
    ['midpoint', 0, -104, 12],
    ['ruin', 83, -54, 13],
    ['ruin', 0, 62, 17],
    ['arena', 0, -278, 18],
    ['threshold', 0, -337, 11],
    ['eclipse', 0, -396, 24],
  ];
  const sites: Site[] = map.map(([kind, x, z, flatRadius], id) => ({
    id,
    kind,
    x,
    z,
    flatRadius,
    elevation: 0,
    name: locations[4]![id]!,
  }));
  const main = [0, 4, 5, 1, 3, 8, 9, 10].map((i) => sites[i]!);
  const pairs = [
    ...main.slice(1).map((s, i) => [main[i]!, s] as const),
    [sites[4]!, sites[2]!],
    [sites[4]!, sites[6]!],
    [sites[0]!, sites[7]!],
  ] as const;
  return {
    sites,
    main,
    routes: pairs.map(([from, to]) => ({
      from,
      to,
      control: { x: (from.x + to.x) / 2, z: (from.z + to.z) / 2 },
    })),
  };
}
