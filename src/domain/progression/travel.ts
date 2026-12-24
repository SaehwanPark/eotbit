import { type Chapter } from './episode';
import { newJourney, type Journey, type Shrine, type Visit } from './journey';

export const lastPlayable: Chapter = 7;
export function visit({
  stageId,
  generatorVersion,
  checkpoint,
  activated,
  bosses,
  shortcutOpen,
  corridorClaimed,
  introSeen,
  mirror,
  night,
  lamp,
  seals,
}: Visit): Visit {
  return {
    stageId,
    generatorVersion,
    checkpoint,
    activated,
    bosses,
    shortcutOpen,
    corridorClaimed,
    introSeen,
    ...(seals ? { seals } : {}),
    ...(mirror ? { mirror } : {}),
    ...(night ? { night } : {}),
    ...(lamp ? { lamp } : {}),
  };
}
export function unlockedStage(data: Visit & Pick<Journey, 'archive'>) {
  return Math.max(
    ...[data, ...data.archive].map((s) => s.stageId + Number(s.bosses.eclipse && s.stageId < 7)),
  );
}
export function destinations(data: Visit & Pick<Journey, 'archive'>) {
  const locations = [visit(data), ...data.archive];
  const next = unlockedStage(data);
  if (next <= lastPlayable && !locations.some((s) => s.stageId === next)) {
    const id = chapters.find((n) => n === next);
    if (id) locations.push({ ...visit(newJourney(0)), stageId: id });
  }
  return locations
    .sort((a, b) => a.stageId - b.stageId)
    .flatMap((s) => s.activated.map((checkpoint) => ({ stageId: s.stageId, checkpoint })));
}
export const chapters: readonly Chapter[] = [1, 2, 3, 4, 5, 6, 7];

export function travelTo(data: Journey, stageId: Chapter, checkpoint: Shrine): Journey | null {
  if (!destinations(data).some((d) => d.stageId === stageId && d.checkpoint === checkpoint))
    return null;
  const all = [visit(data), ...data.archive];
  const target = all.find((v) => v.stageId === stageId) ?? visit(newJourney(data.seed));
  return {
    seed: data.seed,
    rating: data.rating,
    saveVersion: data.saveVersion,
    clears: data.clears,
    completions: data.completions,
    build: data.build,
    echo: data.echo,
    kills: data.kills,
    resonance: data.resonance,
    heals: data.heals,
    ...target,
    stageId,
    checkpoint,
    ending: false,
    archive: all.filter((v) => v.stageId !== stageId),
  };
}
