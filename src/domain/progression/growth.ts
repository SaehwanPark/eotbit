import type { Polarity } from '../combat/polarity';

export const statKeys = ['vit', 'end', 'str', 'res', 'pol'] as const;
export type Stat = (typeof statKeys)[number];
export type Stats = Readonly<Record<Stat, number>>;
export type Core =
  'dawn' | 'star' | 'gold' | 'frost' | 'ember' | 'guardian' | 'afterimage' | 'tide';
export type CrystalStock = Readonly<Record<Polarity, number>>;
export interface Build {
  readonly stats: Stats;
  readonly saber: number;
  readonly crystals: CrystalStock;
  readonly cores: Readonly<Record<Polarity, Core | null>>;
  readonly split: boolean;
}
export const initialBuild: Build = {
  stats: { vit: 10, end: 10, str: 10, res: 10, pol: 10 },
  saber: 0,
  crystals: { white: 0, black: 0 },
  cores: { white: null, black: null },
  split: false,
};

export function level(stats: Stats) {
  return statKeys.reduce((n, key) => n + stats[key] - 10, 1);
}
export function levelCost(stats: Stats) {
  const prior = level(stats) - 1;
  return 200 + 40 * prior + 4 * prior * prior;
}

// 20 이후 절반, 두 번째 소프트 캡 이후에는 처음의 20%만 반영한다.
export function effective(value: number, cap = 35) {
  return (
    Math.min(value, 20) -
    10 +
    Math.max(0, Math.min(cap, value) - 20) * 0.5 +
    Math.max(0, value - cap) * 0.2
  );
}

export function attributes({ stats, saber }: Build) {
  const vit = effective(stats.vit),
    end = effective(stats.end),
    str = effective(stats.str);
  const res = effective(stats.res),
    pol = effective(stats.pol, 30);
  return {
    maxHp: Math.round(100 + 10 * vit),
    heal: Math.round(42 + 4 * vit),
    maxStamina: Math.round(100 + 6 * end),
    regen: 1 + 0.038 * end,
    melee: 1 + 0.09 * str + 0.08 * saber,
    poise: 1 + 0.07 * str,
    stability: 1 - 0.025 * saber,
    homing: 1 + 0.09 * res,
    absorption: 1 + 0.045 * res,
    rhythm: Math.round(res),
    oppositeBonus: Math.min(1, 0.05 * pol),
    perfectBonus: Math.round(1.5 * pol),
  };
}

export function levelUp(build: Build, key: Stat, balance: number) {
  const cost = levelCost(build.stats);
  if (balance < cost || build.stats[key] >= 99) return null;
  const stats = { ...build.stats, [key]: build.stats[key] + 1 };
  return { build: { ...build, stats }, balance: balance - cost };
}

export function forgeCost(saber: number) {
  return 1 + Math.floor(saber / 2);
}
export function forge(build: Build, polarity: Polarity): Build | null {
  const cost = forgeCost(build.saber);
  const amount = build.crystals[polarity];
  if (build.saber >= 10 || amount < cost) return null;
  return {
    ...build,
    saber: build.saber + 1,
    crystals: { ...build.crystals, [polarity]: amount - cost },
  };
}

export interface Bosses {
  readonly monolith: boolean;
  readonly eclipse: boolean;
}
export function equipCore(
  build: Build,
  bosses: Bosses,
  slot: Polarity,
  core: Core | null,
): Build | null {
  if ((core === 'guardian' && !bosses.monolith) || (core === 'afterimage' && !bosses.eclipse))
    return null;
  // 획득한 코어는 하나뿐이라 반대 슬롯으로 옮기면 이전 슬롯이 비워진다.
  const cores = { ...build.cores };
  const other = slot === 'white' ? 'black' : 'white';
  if (cores[other] === core) cores[other] = null;
  cores[slot] = core;
  return { ...build, cores };
}
