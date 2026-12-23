import { z } from 'zod';
import {
  saveVersion,
  shrines,
  canRest,
  unlocked,
  type Journey,
} from '../../domain/progression/journey';
import {
  generatorVersion,
  stageId,
  referenceSeed,
  generateGraph,
  worldSeeds,
} from '../../domain/world/graph';

const stat = z.int().min(10).max(99);
const count = z.int().nonnegative();
const core = z.enum(['guardian', 'afterimage']).nullable();
const shrine = z.enum(shrines);
const record = z
  .strictObject({
    saveVersion: z.literal(saveVersion),
    generatorVersion: z.union([
      z.literal(1),
      z.literal(2),
      z.literal(3),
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
  })
  .refine(({ checkpoint, activated, bosses, build, clears, ending, shortcutOpen }) => {
    if (shortcutOpen && !bosses.monolith) return false;
    const { white, black } = build.cores;
    const owns = unlocked({ bosses, clears });
    if (white && white === black) return false;
    if (bosses.eclipse && (!bosses.monolith || clears === 0)) return false;
    if (ending && !bosses.eclipse) return false;
    if (!owns.monolith && (white === 'guardian' || black === 'guardian')) return false;
    if (!owns.eclipse && (build.split || white === 'afterimage' || black === 'afterimage'))
      return false;
    return (
      new Set(activated).size === activated.length &&
      activated.includes('entrance') &&
      activated.includes(checkpoint) &&
      activated.every((s) => canRest(s, bosses))
    );
  })
  .transform((data) => {
    if (data.generatorVersion === generatorVersion) return data;
    if (data.generatorVersion === 3 && data.seed === referenceSeed)
      return { ...data, generatorVersion };
    // 다른 경로에서는 기존 좌표가 허공이 될 수 있다.
    const graph = generateGraph(worldSeeds(data.seed).graph);
    const { x, z } = graph.main.find((s) => s.kind === data.checkpoint)!;
    return {
      ...data,
      generatorVersion,
      echo: data.echo ? { x, z, amount: data.echo.amount } : null,
    };
  });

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
