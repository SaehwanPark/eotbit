import { type Chapter } from './episode';
import { newJourney, type Journey, type Shrine, type Visit } from './journey';

export const lastPlayable: Chapter = 3;
export function visit({
  stageId,
  generatorVersion,
  checkpoint,
  activated,
  bosses,
  shortcutOpen,
  corridorClaimed,
  introSeen,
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
    ...data,
    ...target,
    stageId,
    checkpoint,
    ending: false,
    archive: all.filter((v) => v.stageId !== stageId),
  };
}
