import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { sceneSchema, inputSchema, seedSchema, stepsSchema, modeSchema } from './protocol';

const steps = z
  .array(
    z.object({
      input: z.array(inputSchema).max(32).optional(),
      ticks: stepsSchema,
      expect: z.record(z.string(), z.json()).optional(),
      capture: z.boolean().optional(),
      reload: z.boolean().optional(),
    }),
  )
  .min(1);
export type ScenarioStep = z.infer<typeof steps>[number];
const setupName = z.string().regex(/^[a-z0-9-]+$/);
const scenarioSchema = z.object({
  seed: seedSchema,
  scene: sceneSchema.optional(),
  mode: modeSchema.default('field'),
  initialSave: z.record(z.string(), z.json()).optional(),
  expedition: z
    .enum([
      'main-route',
      'field-trio',
      'field-leash',
      'shrine-echo',
      'monolith',
      'monolith-fall',
      'eclipse',
      'eclipse-fall',
      'formation',
      'wind',
      'underpass',
      'corridor',
      'bridge-retry',
      'shortcut',
    ])
    .optional(),
  setup: z.union([setupName, z.array(setupName).min(1)]).optional(),
  steps,
});

export async function readScenario(source: string) {
  const chapter = /^chapter-([2-7])-(2026|4)(-side)?$/.exec(source);
  if (chapter)
    return scenarioSchema.parse(
      (await import('./expedition/episode')).singleChapter(
        Number(chapter[2]),
        !!chapter[3],
        Number(chapter[1]),
      ),
    );
  if (source === 'snow-shade')
    return scenarioSchema.parse((await import('./expedition/episode')).snowShade());
  if (source === 'mine-cross')
    return scenarioSchema.parse((await import('./expedition/episode')).mineCross());
  if (source === 'coast-tide')
    return scenarioSchema.parse((await import('./expedition/tide')).coastTide());
  if (source === 'tide-turn' || source === 'tide-hit' || source === 'tide-left')
    return scenarioSchema.parse(
      (await import('./expedition/tide')).returningVolley(
        source !== 'tide-hit',
        source === 'tide-left',
      ),
    );
  if (source === 'saber-window' || source === 'saber-dodge')
    return scenarioSchema.parse(
      (await import('./expedition/strokeWindow')).strokeWindow(source === 'saber-dodge'),
    );
  if (source === 'wet-field' || source === 'wet-court')
    return scenarioSchema.parse(
      (await import('./expedition/wet')).wetBlade(source === 'wet-field'),
    );
  if (source === 'gate-look' || source === 'gate-return')
    return scenarioSchema.parse(
      (await import('./expedition/gate')).gateReturn(source === 'gate-look'),
    );
  if (source === 'saber-monolith')
    return scenarioSchema.parse((await import('./expedition/saber')).saberMonolith());
  if (source === 'coast-return')
    return scenarioSchema.parse((await import('./expedition/fields')).coastReturn());
  if (source === 'rear-mine' || source === 'rear-bridge')
    return scenarioSchema.parse(
      (await import('./expedition/fields')).rearMarker(source === 'rear-mine'),
    );
  if (source.startsWith('patrol-'))
    return scenarioSchema.parse((await import('./expedition/fields')).patrol(source));
  if (source === 'sunset-hard')
    return scenarioSchema.parse((await import('./expedition/finale')).sunset(2026, true));
  if (source.startsWith('sigils-'))
    return scenarioSchema.parse(
      (await import('./expedition/finale')).sigils(
        z.enum(['easy', 'normal', 'hard']).parse(source.slice(7)),
      ),
    );
  if (source === 'duel-15-retry')
    return scenarioSchema.parse((await import('./expedition/duel')).firstNight('white', true));
  if (source === 'duel-15-white')
    return scenarioSchema.parse((await import('./expedition/duel')).firstNight('white'));
  if (source.startsWith('duel-'))
    return scenarioSchema.parse((await import('./expedition/duel')).duel(source));
  if (source.startsWith('rated-gate-'))
    return scenarioSchema.parse((await import('./expedition/measured')).gate(source));
  if (source.startsWith('rated-'))
    return scenarioSchema.parse((await import('./expedition/rated')).rated(source));
  if (source.startsWith('compare-'))
    return scenarioSchema.parse((await import('./expedition/measured')).compare(source));
  if (/^(fork-|trial-)/.test(source))
    return scenarioSchema.parse((await import('./expedition/trials')).trial(source));
  const sky = /^(sky|stair|summit|rescue)-(2026|4)$/.exec(source);
  const palace = /^palace-(2026|4)$/.exec(source);
  const rooms = /^snow-([1-6])$/.exec(source);
  const retry = /^retry-([2-7])-(2026|4)$/.exec(source);
  const route = /^(?:episode-([1-7])|new-run)-(2026|4)(-side)?$/.exec(source);
  const rift = /^rift-(2026|4)$/.exec(source);
  const finale = /^(sunset|morning)-(2026|4)$/.exec(source);
  const after = /^(return|practice)-(2026|4)$/.exec(source);
  const counters = /^counter-(easy|normal|hard)$/.exec(source);
  const parsed = scenarioSchema.parse(
    counters
      ? (await import('./expedition/counter')).counterDemo(counters[1])
      : after
        ? (await import('./expedition/return'))[after[1] === 'return' ? 'homecoming' : 'practice'](
            Number(after[2]),
          )
        : finale
          ? (await import('./expedition/finale'))[finale[1] as 'sunset' | 'morning'](
              Number(finale[2]),
            )
          : rift
            ? (await import('./expedition/episode')).approach(Number(rift[1]))
            : sky
              ? (await import('./expedition/sky')).skyRun(Number(sky[2]), sky[1]!)
              : palace
                ? (await import('./expedition/capital')).palace(Number(palace[1]))
                : rooms
                  ? (await import('./expedition/snow')).chambers(Number(rooms[1]) - 1)
                  : retry
                    ? (await import('./expedition/episode')).retryChapter(
                        Number(retry[2]),
                        'retry-' + retry[1],
                      )
                    : route
                      ? (await import('./expedition/episode')).episode(
                          Number(route[2]),
                          !!route[3],
                          Number(route[1] ?? 7),
                          !route[1],
                        )
                      : source === 'plains' || source === 'plains-side'
                        ? (await import('./expedition/episode')).windcrest(
                            2026,
                            source === 'plains-side',
                          )
                        : source === 'main-route-rush' || source === 'journey-rush'
                          ? (await import('./expedition/rush')).planRush(source === 'journey-rush')
                          : ['journey', 'main-route', 'journey-skip', 'main-route-skip'].includes(
                                source,
                              )
                            ? (await import('./expedition/journey')).planJourney(
                                source.startsWith('journey'),
                                undefined,
                                source.endsWith('-skip'),
                              )
                            : JSON.parse(await readFile(source, 'utf8')),
  );
  // 기록에는 준비 입력도 펼쳐 넣어 나중에 공통 시나리오가 바뀌어도 그대로 재생한다.
  const setup: ScenarioStep[] = [];
  if (parsed.expedition === 'main-route') {
    if (parsed.mode !== 'field') throw Error('등반에는 필드 모드가 필요합니다.');
    setup.push(...(await import('./expedition/journey')).planJourney(false, parsed.seed).steps);
  } else if (parsed.expedition) {
    if (parsed.mode !== 'field' || parsed.seed !== 2026)
      throw Error('고원 입력표는 시드 2026 전용입니다.');
    setup.push(...(await import('./expedition/checkpoints')).planCheckpoint(parsed.expedition));
  }
  const names = typeof parsed.setup === 'string' ? [parsed.setup] : (parsed.setup ?? []);
  for (const name of names) {
    const content = await readFile(
      new URL(`./scenarios/setup/${name}.json`, import.meta.url),
      'utf8',
    );
    setup.push(...steps.parse(JSON.parse(content)));
  }
  return {
    seed: parsed.seed,
    initialSave: parsed.initialSave,
    scene:
      parsed.scene ??
      ([
        'journey',
        'main-route',
        'journey-skip',
        'main-route-skip',
        'journey-rush',
        'main-route-rush',
      ].includes(source)
        ? 'climb'
        : undefined),
    mode: parsed.mode,
    steps: [...setup, ...parsed.steps],
  };
}
