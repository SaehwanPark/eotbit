import type { Passage } from '../../../src/domain/world/passages';
import { contactTicks } from '../../../src/simulation/charge';
import { offset, stoneAt, type Crossing } from '../../../src/domain/world/crossings';
import assert from 'node:assert/strict';
import type { Polarity } from '../../../src/domain/combat/polarity';
import type { World } from '../../../src/simulation/worldRuntime';
import { onRoute, type Site } from '../../../src/domain/world/graph';
import type { Pilot, Action } from './pilot';

// 현재 속도로 가장 가까이 지날 시각을 추정한다. 이미 깔린 빔이 있으면 그쪽을 우선한다.
export function incoming(world: World) {
  const { shots, beams } = world.barrage;
  let time = Infinity;
  let color: Polarity | null = null;
  for (let i = 0; i < shots.count; i++) {
    const dx = shots.x[i]! - world.x,
      dz = shots.z[i]! - world.z;
    const vx = shots.vx[i]!,
      vz = shots.vz[i]!;
    const t = -(dx * vx + dz * vz) / (vx * vx + vz * vz);
    if (!(t > 0 && t <= 0.42 && t < time) || Math.hypot(dx + vx * t, dz + vz * t) > 1.25) continue;
    time = t;
    color = shots.black[i] ? 'black' : 'white';
  }
  for (const wave of world.barrage.waves) {
    const eta = (Math.hypot(wave.x - world.x, wave.z - world.z) - wave.radius) / 14;
    if (!wave.crossed && eta > 0 && eta < time) {
      time = eta;
      color = wave.polarity;
    }
  }
  for (const b of beams) {
    if (!b.active || b.firesAt > world.tick + 16) continue;
    const dx = b.x - world.x,
      dz = b.z - world.z;
    const vx = b.endX - b.x,
      vz = b.endZ - b.z;
    const t = Math.max(0, Math.min(1, -(dx * vx + dz * vz) / (vx * vx + vz * vz)));
    if (Math.hypot(dx + vx * t, dz + vz * t) < 1.2) return { time: 0, color: b.color };
  }
  return { time, color };
}

export function clear(pilot: Pilot, site: Site | Passage) {
  const { world, field } = pilot;
  const rated =
    pilot.campaign.data.rating.difficulty !== 'easy' && site !== field.layout.spawns[0]?.site;
  const cadence = pilot.fieldCadence ?? (rated ? 6 : site.elevation >= 60 ? 8 : 10);
  const captures = new Set<string>();
  const pack = field.enemies.filter((enemy) => enemy.spawn.site === site);
  pilot.walk(
    site,
    site.kind === 'passage'
      ? site.flatRadius - 1.2
      : site.kind === 'arena' && site.elevation >= 60
        ? site.flatRadius - 3
        : site.flatRadius + 3.8,
  );

  const start = world.tick;
  let lastAttack = 0,
    lastLock = 0;
  while (true) {
    const { tick, locked, fighter } = world;
    assert(
      fighter.hp > 0 && tick - start <= 5400,
      site.name +
        ' 돌파 실패 ' +
        JSON.stringify({
          tick,
          hp: fighter.hp,
          x: world.x,
          z: world.z,
          y: world.ground,
          g: fighter.gauge,
          lock: locked?.id,
          alive: pack
            .filter((e) => e.hp > 0)
            .map((e) => [e.id, e.spawn.role, e.hp, e.x, e.z, e.ground]),
          last: pilot.events.slice(-3),
        }),
    );
    const alive = pack
      .filter((e) => e.hp > 0)
      .sort((a, b) => pilot.distance(a) - pilot.distance(b));
    const nearest = alive[0];
    const orb = world.barrage.counters.pending[0];
    if (orb && !locked && fighter.hp > 0 && (pack.length <= 3 || !nearest)) {
      pilot.checkpoint(true);
      if (fighter.polarity !== orb.polarity) pilot.act(8, [], ['switch']);
      pilot.turn(orb);
      const wait =
        orb.due +
        (orb.remaining - 1) * orb.interval +
        Math.ceil(pilot.distance(orb) * 6) -
        world.tick;
      if (wait > 0) {
        pilot.act(wait, ['guard'], fighter.polarity === orb.polarity ? [] : ['switch']);
        pilot.checkpoint(true);
      }
      pilot.act(2);
      continue;
    }
    if (!nearest) break;
    const distance = pilot.distance(nearest);
    const frame = alive.some((e) => e.mode === 'windup')
      ? 'windup'
      : world.barrage.waves.length
        ? 'wave'
        : world.barrage.shots.count >= 3
          ? 'volley'
          : distance < 3
            ? 'near'
            : '';
    if (frame && !captures.has(frame)) {
      pilot.checkpoint(true);
      captures.add(frame);
    }
    if (
      locked &&
      tick - lastLock > 24 &&
      (pilot.distance(locked) > distance + 3 || !alive.some((e) => e === locked))
    ) {
      pilot.act(5, [], ['lock']);
      lastLock = world.tick;
      continue;
    }
    if (!locked && !field.traversal.clear(world, nearest)) {
      const deck = field.traversal.terraces.find((t) => t.archer === nearest);
      if (deck) {
        pilot.walk(offset(deck, -7, 0), 0.6);
        pilot.turn(nearest);
      } else pilot.act(16, ['right']);
      continue;
    }
    if (!locked && distance <= 27.7) {
      pilot.act(7, ['forward'], ['lock']);
      lastLock = world.tick;
      continue;
    }
    const { stamina, hp, stats, action, polarity } = fighter;
    const gauge = pilot.strategy === 'blade' ? 0 : fighter.gauge;
    const ready = action.kind === 'LOCOMOTION' || action.kind === 'GUARD';
    const switchForAttack = (locked ?? nearest).polarity === polarity;
    const hurt = hp <= stats.maxHp - pilot.healAfter;
    // 전조를 읽고 입력 간격 안에 닿는 돌진을 먼저 받아친다.
    const charging = alive.find(
      (e) =>
        (e.mode === 'warning' || e.mode === 'rush') &&
        contactTicks(world, e, e.angle, e.warningAt + 36 - tick, true) <= cadence + 3,
    );
    if (charging && ready && stamina >= 20) {
      const front =
        (charging.x - world.x) * Math.sin(world.facing) -
          (charging.z - world.z) * Math.cos(world.facing) >
        0;
      if (!front) pilot.act(cadence, ['right'], ['dodge']);
      else {
        if (action.kind === 'GUARD' && tick - fighter.started > 6) pilot.act(1);
        pilot.act(cadence, ['guard']);
      }
      continue;
    }
    const rush = alive.some(
      (enemy) =>
        (enemy.mode === 'rush' && pilot.distance(enemy) < 5) ||
        (enemy.mode === 'warning' &&
          enemy.warningAt + 38 < tick + cadence &&
          pilot.distance(enemy) < 2.8),
    );
    const threat = incoming(world);
    if (ready && rated && orb && orb.due - tick <= 10 && stamina > 30 && alive.length > 2) {
      pilot.act(22, ['right'], ['dodge']);
      continue;
    }
    let move: Action[] = distance > 2.42 ? ['forward'] : [];
    const tap: Action[] = hurt && world.rewards.heals && ready ? ['heal'] : [];
    if (!ready) {
      if (fighter.rhythmReady && stamina < 24) tap.push('switch');
      move = [];
    } else if (
      locked &&
      site.kind !== 'passage' &&
      locked.ground - world.ground > 1.8 &&
      distance < 10
    ) {
      move = distance > 6.8 ? ['forward'] : distance < 6 ? ['back'] : [];
      if (polarity === locked.polarity && gauge >= 20) tap.push('switch');
      else if (gauge >= 20 && world.view.contains(locked.x, locked.heightAt(tick), locked.z))
        tap.push('ranged');
      else if (threat.color) {
        move = ['guard'];
        if (polarity !== threat.color) tap.push('switch');
      }
    } else if (
      locked &&
      alive.length >= 6 &&
      distance < 3.8 &&
      gauge >= (rated ? 22 : 40) &&
      !rush
    ) {
      move = [];
      tap.push(switchForAttack ? 'switch' : 'melee');
    } else if (rush && stamina > 25) move = ['guard'];
    else if (threat.time < (rated ? 0.37 : 0.24) && stamina > 20 && (gauge < 100 || distance > 4)) {
      move.push('guard');
      if (polarity !== threat.color) tap.push('switch');
    } else if (
      gauge >= (rated ? 22 : 30) &&
      locked &&
      distance > 2.7 &&
      (!rated || site.id !== 6 || field.layout.stageId !== 1)
    ) {
      move = [];
      tap.push('ranged');
    } else if (distance <= 2.78 && stamina > 22 && tick - lastAttack >= 18) {
      move = [];
      if (switchForAttack) tap.push('switch');
      else {
        tap.push(gauge >= (rated ? 22 : 100) ? 'melee' : 'attack');
        lastAttack = tick;
      }
    } else if (distance <= 3.8 && stamina < 23) move = ['back', 'left'];
    else if (distance > 4 && switchForAttack && tick - lastLock >= 21 && !threat.color)
      tap.push('switch');
    const before = pilot.distance(nearest);
    pilot.act(cadence, move, tap);
    if (
      ready &&
      move.length === 1 &&
      move[0] === 'forward' &&
      before > 2.78 &&
      pilot.distance(nearest) >= before - 0.025 &&
      !fighter.airborne &&
      stamina >= 25
    )
      pilot.act(34, ['right'], field.layout.generatorVersion === 5 ? ['jump'] : []);
  }
  while (world.fighter.action.kind !== 'LOCOMOTION') pilot.act(1);
}

export function cross(pilot: Pilot, section: Crossing, reverse = false) {
  const { world, field } = pilot;
  const stones = reverse ? [...section.stones].reverse() : section.stones;
  pilot.walk(stones[0]!, 0.35);
  pilot.act(15);
  pilot.checkpoint(true);
  for (const [i, s] of stones.entries()) {
    if (!i) continue;
    if (section.kind === 'steps' && field.layout.stageId === 6) {
      const age = world.tick % 300;
      if (age >= 150 && age < 264) pilot.act(264 - age);
    }
    const target = stoneAt(section, s, world.tick + 42);
    pilot.turn(target);
    const next = stoneAt(section, s, world.tick);
    assert(
      world.view.contains(next.x, next.y, next.z),
      section.name + ' 다음 착지점이 화면 밖입니다.',
    );
    const color = s.kind === 'white' || s.kind === 'black' ? s.kind : null;
    pilot.act(14, ['forward'], ['jump']);
    assert(world.fighter.airborne, section.name + ' 이륙 실패 ' + i);
    pilot.act(7, ['forward'], color && color !== world.fighter.polarity ? ['switch'] : []);
    if (i === 2) pilot.checkpoint(true);
    for (let n = 0; world.fighter.airborne && n < 60; n++) {
      pilot.act(1, pilot.distance(target) > 0.34 ? ['forward'] : []);
    }
    assert(
      field.traversal.standing?.stone === s,
      section.name +
        ' 착지 실패 ' +
        i +
        ' ' +
        JSON.stringify({
          x: world.x,
          z: world.z,
          y: world.ground,
          target,
          standing: field.traversal.standing?.stone,
        }),
    );
    pilot.act(15);
  }
  pilot.checkpoint();
}

export function travel(pilot: Pilot, from: number, to: number, skip = false) {
  const { routes, sites } = pilot.field.layout.graph;
  const route = routes.find(
    (r) => (r.from.id === from && r.to.id === to) || (r.from.id === to && r.to.id === from),
  );
  const start = sites[from],
    goal = sites[to];
  assert(route && start && goal, '시드 ' + pilot.world.seed + '의 경로가 바뀌었습니다.');
  if (!(pilot.field.rift && from === 3) && from > 0 && pilot.distance(start) > 3)
    pilot.walk(start, 2.7);
  const section = pilot.field.traversal.sections.find((c) => c.route === route);
  const posts = pilot.field.posts.filter((p) => p.site.route === route);
  function sweep(after: boolean) {
    for (const post of posts) {
      if (post.site.after !== after) continue;
      if (!skip) {
        clear(pilot, post.site);
        continue;
      }
      pilot.walk(post, Math.min(7, post.site.flatRadius));
      pilot.turn(post);
      pilot.act(27, ['forward'], ['dodge']);
    }
  }
  sweep(from > to);
  if (section) cross(pilot, section, from > to);
  else pilot.walk(onRoute(route, 0.5), 1);
  sweep(from < to);
  if (goal.kind === 'monolith') return;
  if (goal.kind === 'arena' || goal.kind === 'branch') clear(pilot, goal);
  else {
    pilot.walk(goal, 2);
    pilot.walk(
      pilot.field.stones.find((p) => p.kind === goal.kind)!,
      2.5,
    );
  }
  pilot.checkpoint(goal.kind === 'branch');
}
