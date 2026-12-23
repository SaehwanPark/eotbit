import { generateGraph, generatorVersion, stageId, worldSeeds } from './graph';
import { decorate, populate } from './placement';

export function planHighland(masterSeed: number, propAttempts = 19) {
  // 편성과 장식 난수열을 보존해 경로 변화의 영향을 분리한다.
  const seeds = worldSeeds(masterSeed, stageId, 1);
  const graph = generateGraph(worldSeeds(masterSeed).graph);
  const spawns = populate(graph, seeds.squads);
  const arenas = graph.main.filter((s) => s.kind === 'arena');
  const terraces = [arenas[1], arenas.at(-1)].map((site) =>
    spawns.find((spawn) => spawn.site === site && spawn.role === 'gunner')!,
  );
  const props = decorate(graph, seeds.props, propAttempts).filter(
    (p) => !terraces.some((t) => Math.hypot(t.x - p.x, t.z - p.z) < 8 + p.radius),
  );
  return {
    masterSeed,
    generatorVersion,
    stageId,
    graph,
    crossingSeed: worldSeeds(masterSeed, stageId, 2).terrain,
    terrainSeed: seeds.terrain,
    props,
    spawns,
    terraces,
  };
}

export type Highland = ReturnType<typeof planHighland>;
