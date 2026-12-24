import { seals } from '../../domain/world/snow';
import { z } from 'zod';
import {
  saveVersion,
  plainVersion,
  shrines,
  canRest,
  unlocked,
  type Journey,
  type Visit,
} from '../../domain/progression/journey';
import { generatorVersion, stageId } from '../../domain/world/graph';
import { migrate } from '../../domain/progression/migrate';

const stat = z.int().min(10).max(99);
const count = z.int().nonnegative();
const core = z
  .enum(['dawn', 'star', 'gold', 'frost', 'ember', 'guardian', 'afterimage', 'tide'])
  .nullable();
const shrine = z.enum(shrines);
const legacy = z.strictObject({
  saveVersion: z.literal(1),
  generatorVersion: z.union([
    z.literal(1),
    z.literal(2),
    z.literal(3),
    z.literal(4),
    z.literal(generatorVersion),
  ]),
  corridorClaimed: z.boolean().default(false),
  shortcutOpen: z.boolean().default(false),
  stageId: z.literal(stageId),
  seed: z.int().min(0).max(0xffffffff),
  checkpoint: shrine,
  activated: z.array(shrine).min(1).max(3),
  bosses: z.strictObject({ monolith: z.boolean(), eclipse: z.boolean() }),
  clears: count.default(0),
  ending: z.boolean().default(false),
  build: z.strictObject({
    stats: z.strictObject({ vit: stat, end: stat, str: stat, res: stat, pol: stat }),
    crystals: z.strictObject({ white: count, black: count }),
    saber: z.int().min(0).max(10),
    cores: z.strictObject({ white: core, black: core }),
    split: z.boolean(),
  }),
  echo: z
    .strictObject({
      layer: z.enum(['upper', 'lower']).optional(),
      amount: z.int().positive(),
      x: z.number().min(-250).max(300),
      z: z.number().min(-800).max(180),
    })
    .nullable(),
  kills: count,
  resonance: count,
  heals: count,
});
const chapter = z.literal([1, 2, 3, 4, 5, 6, 7]);
const visit = legacy
  .pick({
    checkpoint: true,
    activated: true,
    bosses: true,
    shortcutOpen: true,
    corridorClaimed: true,
  })
  .extend({
    stageId: chapter,
    generatorVersion: z.literal([generatorVersion, plainVersion]),
    seals: z.array(z.enum(seals)).max(3).optional(),
    mirror: z.boolean().optional(),
    night: z.boolean().optional(),
    lamp: z.boolean().optional(),
    introSeen: z.boolean().default(true),
  });
function validVisit(v: Visit) {
  return (
    (v.stageId === 4
      ? new Set(v.seals).size === (v.seals?.length ?? 0) &&
        (!v.bosses.monolith || (v.seals?.length ?? 0) >= 2) &&
        (!(v.bosses.eclipse || v.activated.includes('threshold')) || v.seals?.length === 3)
      : v.seals === undefined) &&
    (v.stageId === 7
      ? (!v.bosses.monolith || v.mirror === true) &&
        (!v.night || (v.bosses.monolith && v.activated.includes('threshold'))) &&
        (!v.bosses.eclipse || v.night === true)
      : v.mirror === undefined && v.night === undefined) &&
    (!v.lamp || v.stageId === 3) &&
    (v.stageId === 1 || v.generatorVersion === plainVersion) &&
    (!v.bosses.eclipse || v.bosses.monolith) &&
    (!v.shortcutOpen || v.bosses.monolith) &&
    new Set(v.activated).size === v.activated.length &&
    v.activated.includes('entrance') &&
    v.activated.includes(v.checkpoint) &&
    v.activated.every((s) => canRest(s, v.bosses))
  );
}
const current = legacy.extend({
  ...visit.shape,
  archive: z.array(visit).max(6).default([]),
  echo: legacy.shape.echo.unwrap().extend({ stageId: chapter.optional() }).nullable(),
  saveVersion: z.literal(saveVersion),
  generatorVersion: z.literal([generatorVersion, plainVersion]),
  completions: count,
});
const record = z
  .union([
    current,
    legacy.transform((data) => ({
      ...data,
      saveVersion,
      completions: 0,
      archive: [],
      introSeen: true,
    })),
  ])
  .refine((data) => {
    const { bosses, build, clears, ending, shortcutOpen } = data;
    const all = [data, ...data.archive].sort((a, b) => a.stageId - b.stageId);
    if (
      all.some(
        (v, i) =>
          v.stageId !== i + 1 || !validVisit(v) || (i < all.length - 1 && !v.bosses.eclipse),
      )
    )
      return false;
    if (data.echo && 'stageId' in data.echo && (data.echo.stageId ?? 1) > all.length) return false;
    if (all.length > 1 && !clears) return false;
    if (shortcutOpen && !bosses.monolith) return false;
    const { white, black } = build.cores;
    if ((white === 'dawn' || black === 'dawn' || all[6]?.bosses.eclipse) && !data.completions)
      return false;
    if (data.completions > clears) return false;
    const owns = unlocked({ bosses, clears });
    if ((white === 'tide' || black === 'tide') && !all[1]?.bosses.eclipse) return false;
    if ((white === 'ember' || black === 'ember') && !all[2]?.bosses.eclipse) return false;
    if ((white === 'frost' || black === 'frost') && !all[3]?.bosses.eclipse) return false;
    if ((white === 'gold' || black === 'gold') && !all[4]?.bosses.eclipse) return false;
    if ((white === 'star' || black === 'star') && !all[5]?.bosses.eclipse) return false;
    if (white && white === black) return false;
    if (bosses.eclipse && (!bosses.monolith || clears === 0)) return false;
    if (ending && !bosses.eclipse) return false;
    if (!owns.monolith && (white === 'guardian' || black === 'guardian')) return false;
    if (!owns.eclipse && (build.split || white === 'afterimage' || black === 'afterimage'))
      return false;
    return true;
  })
  .transform(migrate);

export type StoragePort = Pick<Storage, 'getItem' | 'setItem'>;
export type SaveWarning = 'incompatible' | 'unavailable' | 'conflict';

export class GameSave {
  private original: string | null = null;
  warning: SaveWarning | null = null;

  constructor(
    private readonly storage: () => StoragePort,
    private readonly key = 'eotbit.highland',
  ) {}

  read(): Journey | null {
    try {
      this.original = this.storage().getItem(this.key);
    } catch {
      this.warning = 'unavailable';
      return null;
    }
    if (this.original === null) return null;
    try {
      return record.parse(JSON.parse(this.original));
    } catch {
      this.warning = 'incompatible';
      return null;
    }
  }

  retry(data: Journey) {
    if (this.warning !== 'unavailable') return false;
    this.warning = null;
    return this.write(data);
  }
  write(data: Journey) {
    if (this.warning) return false;
    try {
      const storage = this.storage();
      // 다른 탭에서 먼저 저장한 경우 오래된 진행을 덮어쓰지 않는다.
      if (storage.getItem(this.key) !== this.original) {
        this.warning = 'conflict';
        return false;
      }
      const next = JSON.stringify(record.parse(data));
      storage.setItem(this.key, next);
      this.original = next;
      return true;
    } catch {
      this.warning = 'unavailable';
      return false;
    }
  }
}
