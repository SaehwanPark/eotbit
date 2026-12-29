import { begin } from '../domain/progression/difficulty';
import { newJourney, type Journey } from '../domain/progression/journey';
import { travelTo, chapters } from '../domain/progression/travel';
import { offset } from '../domain/world/crossings';
import type { World } from '../simulation/worldRuntime';

export function sceneJourney(name: string, seed: number): Journey | undefined {
  if (name === 'counter-pack')
    return {
      ...newJourney(seed),
      introSeen: true,
      rating: begin('hard'),
      bosses: { monolith: true, eclipse: false },
    };
  const stage = name.startsWith('retry-')
    ? Number(name.slice(6))
    : (
        {
          complete: 7,
          rift: 7,
          twins: 7,
          noon: 7,
          night: 7,
          sky: 6,
          stair: 6,
          summit: 6,
          capital: 5,
          guard: 5,
          clock: 5,
          snow: 4,
          ice: 4,
          mine: 3,
          horn: 3,
          furnace: 3,
        } as Record<string, number>
      )[name];
  if (!stage) return;
  let data = newJourney(seed);
  for (const n of chapters.slice(1, stage)) {
    data = travelTo(
      {
        ...data,
        ...(data.stageId === 4 ? { seals: ['reflection', 'switch', 'chime'] as const } : {}),
        introSeen: true,
        clears: 1,
        bosses: { monolith: true, eclipse: true },
      },
      n,
      'entrance',
    )!;
  }
  if (['sky', 'stair', 'summit'].includes(name))
    return {
      ...data,
      introSeen: true,
      bosses: { monolith: name === 'summit', eclipse: false },
      build: { ...data.build, stats: { vit: 24, end: 15, str: 24, pol: 14, res: 20 }, saber: 7 },
    };
  if (name === 'complete') {
    const night = sceneJourney('night', seed)!;
    return {
      ...night,
      bosses: { monolith: true, eclipse: true },
      completions: 1,
      clears: 2,
      kills: 258,
      build: {
        ...night.build,
        cores: { white: 'star', black: 'dawn' },
        crystals: { white: 30, black: 23 },
        split: true,
      },
      heals: 8,
      echo: { stageId: 2, x: 4, z: -20, amount: 456 },
      corridorClaimed: true,
      shortcutOpen: true,
    };
  }
  if (stage === 7 && !name.startsWith('retry')) {
    const late = name === 'noon' || name === 'night';
    return {
      ...data,
      introSeen: true,
      ...(name === 'night' ? { night: true } : {}),
      ...(name !== 'rift' ? { mirror: true } : {}),
      checkpoint: late ? 'threshold' : 'entrance',
      activated: late ? ['entrance', 'midpoint', 'threshold'] : ['entrance'],
      bosses: { monolith: late, eclipse: false },
      resonance: 333,
      build: { ...data.build, stats: { vit: 27, end: 16, str: 27, res: 23, pol: 15 }, saber: 9 },
    };
  }
  if (name === 'snow')
    data = {
      ...data,
      build: { ...data.build, stats: { vit: 19, end: 13, str: 18, pol: 12, res: 16 }, saber: 4 },
    };
  if (name.startsWith('retry-'))
    return {
      ...data,
      introSeen: true,
      checkpoint: 'threshold',
      activated: ['entrance', 'midpoint', 'threshold'],
      resonance: 333,
      bosses: { monolith: true, eclipse: false },
      ...(stage === 4 ? { seals: ['reflection', 'switch', 'chime'] as const } : {}),
      ...(stage === 7 ? { mirror: true } : {}),
      ...(stage === 3 ? { lamp: true } : {}),
    };
  if (['capital', 'guard', 'clock'].includes(name))
    return {
      ...data,
      introSeen: true,
      bosses: { monolith: name === 'clock', eclipse: false },
      build: { ...data.build, stats: { vit: 22, end: 14, str: 21, res: 19, pol: 12 }, saber: 5 },
    };
  if (name === 'ice')
    return {
      ...data,
      introSeen: true,
      seals: ['reflection', 'switch', 'chime'],
      bosses: { monolith: true, eclipse: false },
      build: { ...data.build, stats: { ...data.build.stats, vit: 24 } },
    };
  if (name === 'furnace')
    data = { ...data, build: { ...data.build, stats: { ...data.build.stats, vit: 30 } } };
  return { ...data, introSeen: true, bosses: { monolith: name === 'furnace', eclipse: false } };
}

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

export function ruinsScene(world: World) {
  const field = world.field!,
    t = field.traversal.terraces[0]!;
  const blade = field.enemies.find(
    (e) => e.spawn.site === t.archer.spawn.site && e.spawn.role === 'blade',
  )!;
  for (const e of field.enemies) if (e !== blade && e !== t.archer) e.hp = 0;
  field.current = field.layout.terraces[0]!.site;
  const yaw = Math.atan2(t.ux, -t.uz);
  Object.assign(world, offset(t, -7, 0), { yaw, facing: yaw, ground: t.y - 3.15 });
  Object.assign(blade, offset(t, -3, 4));
  field.traversal.advance(world);
  world.view.update(world, true);
  return { t, blade };
}

export function setupScene(world: World, name: string) {
  if (['climb', 'rift', 'noon', 'night', 'complete'].includes(name)) return;
  if (name === 'twins') {
    const b = world.field!.monolith;
    Object.assign(world, { x: b.x, z: b.z + 15, ground: b.ground });
    world.field!.current = b.arena;
    world.view.update(world, true);
    return;
  }
  if (name.startsWith('retry-') || name === 'snow' || name === 'sky') return;
  if (name === 'stair' || name === 'summit') {
    const field = world.field!;
    if (name === 'stair') {
      const s = field.traversal.sections.find((c) => c.kind === 'steps')!.stones[7]!;
      field.current = field.layout.graph.sites[3]!;
      Object.assign(world, { x: s.x, z: s.z, ground: s.y });
    } else {
      const boss = field.eclipse;
      field.current = boss.arena;
      Object.assign(world, { x: boss.x, z: boss.z + 12, ground: boss.arena.elevation });
      boss.tryEnter(world);
      boss.hp = boss.maxHp * 0.59;
    }
    world.view.update(world, true);
    return;
  }
  if (!world.field || (name !== 'guard' && world.seed !== 2026))
    throw Error('장면 재생에는 바람마루 시드 2026이 필요합니다.');
  switch (name) {
    case 'counter-pack': {
      const field = world.field;
      const site = field.layout.graph.sites[7]!;
      field.current = site;
      world.x = site.x;
      world.z = site.z + 5;
      world.fighter.gauge = 100;
      world.fighter.polarity = 'black';
      let i = 0;
      for (const e of field.enemies) {
        if (e.spawn.site !== site || i >= 3) {
          e.hp = 0;
          continue;
        }
        e.x = site.x + (i - 1) * 2;
        e.z = site.z - 3;
        e.polarity = 'white';
        e.groggyUntil = 60;
        i++;
      }
      break;
    }
    case 'capital':
      break;
    case 'guard':
    case 'clock': {
      const field = world.field!;
      const site = field.layout.graph.sites[name === 'guard' ? 4 : 10]!;
      field.current = site;
      Object.assign(world, { x: site.x, z: site.z + 15, ground: 0 });
      if (name === 'clock') {
        world.fighter.gauge = 100;
        field.eclipse.tryEnter(world);
        field.eclipse.hp = Math.floor(field.eclipse.maxHp * 0.55);
      }
      world.view.update(world, true);
      break;
    }
    case 'mine':
    case 'horn':
    case 'ice':
    case 'furnace': {
      const field = world.field!;
      const site = field.layout.graph.sites[name === 'mine' ? 1 : name === 'horn' ? 4 : 10]!;
      field.current = site;
      Object.assign(world, {
        x: site.x,
        z: name === 'mine' ? -87 : site.z + 10,
        ground: site.elevation,
      });
      if (name === 'mine') world.fighter.gauge = 100;
      if (name === 'horn') world.yaw = Math.PI;

      world.view.update(world, true);
      break;
    }
    case 'flat': {
      const { t, blade } = ruinsScene(world);
      t.archer.hp = 0;
      Object.assign(blade, offset(t, -5, 0));
      break;
    }
    case 'cover': {
      const { t, blade } = ruinsScene(world);
      blade.hp = 0;
      Object.assign(world, offset(t, -6, -3.8));
      world.yaw = world.facing = Math.atan2(t.x - world.x, world.z - t.z);
      world.view.update(world, true);
      world.barrage.beams[0]!.aim(world, t.x, t.z, world.yaw + Math.PI, t.archer.polarity, 72, t.y);
      break;
    }
    case 'ruins':
      ruinsScene(world);
      break;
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
