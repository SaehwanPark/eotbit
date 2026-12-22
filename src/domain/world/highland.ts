import { generateGraph, generatorVersion, stageId, worldSeeds } from './graph';
import { decorate, populate } from './placement';

export function planHighland(masterSeed: number, propAttempts = 19) {
  // 1의 그래프·지면·스폰 좌표를 보존하고 새 지형만 독립된 난수열로 만든다.
  const seeds = worldSeeds(masterSeed, stageId, 1);
  const graph = generateGraph(seeds.graph);
  return {
    masterSeed,
    generatorVersion,
    stageId,
    graph,
    crossingSeed: worldSeeds(masterSeed).terrain,
    terrainSeed: seeds.terrain,
    props: decorate(graph, seeds.props, propAttempts),
    spawns: populate(graph, seeds.squads),
  };
}

export type Highland = ReturnType<typeof planHighland>;
