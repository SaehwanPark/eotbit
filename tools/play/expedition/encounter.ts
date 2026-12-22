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

const cadence = 10;
function clear(pilot: Pilot, site: Site) {
  const { world, field } = pilot;
  const pack = field.enemies.filter((enemy) => enemy.spawn.site === site);
  pilot.walk(site, site.flatRadius + 3.8);
  const start = world.tick;
  let lastAttack = 0,
    lastLock = 0;
  while (true) {
    const { tick, locked, fighter } = world;
    assert(fighter.hp > 0 && tick - start <= 3000, site.name + ' 돌파 실패');
    const alive = pack
      .filter((e) => e.hp > 0)
      .sort((a, b) => pilot.distance(a) - pilot.distance(b));
    const nearest = alive[0];
    if (!nearest) break;
    const distance = pilot.distance(nearest);
    if (
      locked &&
      tick - lastLock > 24 &&
      (pilot.distance(locked) > distance + 3 || !alive.some((e) => e === locked))
    ) {
      pilot.act(5, [], ['lock']);
      lastLock = world.tick;
      continue;
    }
    if (!locked && distance <= 27.7) {
      pilot.act(7, ['forward'], ['lock']);
      lastLock = world.tick;
      continue;
    }
    const { stamina, hp, stats, action, polarity, gauge } = fighter;
    const ready = action.kind === 'LOCOMOTION' || action.kind === 'GUARD';
    const switchForAttack = (locked ?? nearest).polarity === polarity;
    const hurt = hp <= stats.maxHp - Math.min(38, stats.heal);
    const rush = alive.some(
      (enemy) =>
        (enemy.mode === 'rush' && pilot.distance(enemy) < 5) ||
        (enemy.mode === 'warning' &&
          enemy.warningAt + 38 < tick + cadence &&
          pilot.distance(enemy) < 2.8),
    );
    const threat = incoming(world);
    let move: Action[] = distance > 2.42 ? ['forward'] : [];
    const tap: Action[] = hurt && world.rewards.heals && ready ? ['heal'] : [];
    if (!ready) {
      if (fighter.rhythmReady && stamina < 24) tap.push('switch');
      move = [];
    } else if (rush && stamina > 25) move = ['guard'];
    else if (threat.time < 0.24 && stamina > 20 && (gauge < 100 || distance > 4)) {
      move.push('guard');
      if (polarity !== threat.color) tap.push('switch');
    } else if (gauge >= 100 && locked && distance > 3.6 && alive.length > 1) {
      move = [];
      tap.push('ranged');
    } else if (distance <= 2.65 && stamina > 22 && tick - lastAttack >= 18) {
      move = [];
      if (switchForAttack) tap.push('switch');
      else {
        tap.push(gauge >= 100 ? 'melee' : 'attack');
        lastAttack = tick;
      }
    } else if (distance <= 3.8 && stamina < 23) move = ['back', 'left'];
    else if (distance > 4 && switchForAttack && tick - lastLock >= 21 && !threat.color)
      tap.push('switch');
    pilot.act(cadence, move, tap);
  }
  while (world.fighter.action.kind !== 'LOCOMOTION') pilot.act(1);
}

export function travel(pilot: Pilot, from: number, to: number) {
  const { routes, sites } = pilot.field.layout.graph;
  const route = routes.find(
    (r) => (r.from.id === from && r.to.id === to) || (r.from.id === to && r.to.id === from),
  );
  const start = sites[from],
    goal = sites[to];
  assert(route && start && goal, '시드 2026의 경로가 바뀌었습니다.');
  if (from > 0 && pilot.distance(start) > 3) pilot.walk(start, 2.7);
  pilot.walk(onRoute(route, 0.5), 1);
  if (goal.kind === 'arena' || goal.kind === 'branch') clear(pilot, goal);
  else pilot.walk(goal, 4);
  pilot.checkpoint(goal.kind === 'branch');
}
