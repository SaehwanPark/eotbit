import { generateGraph, generatorVersion, stageId, worldSeeds } from './graph';
import { decorate, populate } from './placement';

export function planHighland(masterSeed: number, propAttempts = 19) {
  const seeds = worldSeeds(masterSeed);
  const graph = generateGraph(seeds.graph);
  return {
    masterSeed,
    generatorVersion,
    stageId,
    graph,
    terrainSeed: seeds.terrain,
    props: decorate(graph, seeds.props, propAttempts),
    spawns: populate(graph, seeds.squads),
  };
}

export type Highland = ReturnType<typeof planHighland>;
