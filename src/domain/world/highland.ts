import { generateGraph, generatorVersion, stageId, worldSeeds } from './graph';
import { decorate, populate } from './placement';

export function planHighland(masterSeed: number, propAttempts = 19) {
  // 편성과 장식 난수열을 보존해 고정 경로의 영향을 분리한다.
  const seeds = worldSeeds(masterSeed, stageId, 1);
  const graph = generateGraph(seeds.graph);
  return {
    masterSeed,
    generatorVersion,
    stageId,
    graph,
    crossingSeed: worldSeeds(masterSeed, stageId, 2).terrain,
    terrainSeed: seeds.terrain,
    props: decorate(graph, seeds.props, propAttempts),
    spawns: populate(graph, seeds.squads),
  };
}

export type Highland = ReturnType<typeof planHighland>;
