import type { World } from '../simulation/worldRuntime';

// 시드 2026의 전투장에 마지막 검병 하나가 남은 상황을 고정한다.
// 이후에는 일반 플레이와 같은 입력과 판정을 사용한다.
export function cliffScene(w: World, side: number) {
  const field = w.field!;
  const site = field.layout.graph.sites[6]!;
  field.current = site;
  const foe = field.enemies.find((e) => e.spawn.site === site && e.spawn.role === 'blade')!;
  for (const e of field.enemies) if (e !== foe) e.hp = 0;
  w.campaign!.update({ bosses: { monolith: true, eclipse: false } });
  const start = site.x - 16.5;
  Object.assign(w, {
    x: start,
    z: site.z + side,
    ground: site.elevation,
    yaw: Math.PI / 2,
    facing: Math.PI / 2,
  });
  Object.assign(foe, { x: start + 5, z: w.z, ground: w.ground });
  field.traversal.advance(w);
  w.view.update(w, true);
  foe.warnCharge(w, -Math.PI / 2);
  w.rewards.resonance = 255;
  return { foe, start };
}

export function setupScene(world: World, name: string) {
  if (!world.field || world.seed !== 2026)
    throw Error('장면 재생에는 바람마루 시드 2026이 필요합니다.');
  switch (name) {
    case 'cliff':
      cliffScene(world, -4);
      break;
    case 'shelf':
      cliffScene(world, 4);
      break;
    default:
      throw Error('지원하지 않는 장면');
  }
}
