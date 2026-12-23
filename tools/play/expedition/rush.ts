import assert from 'node:assert/strict';
import type { Point } from '../../../src/domain/world/graph';
import { fight } from './boss';
import { cross, incoming } from './encounter';
import { rest, retry } from './journey';
import { Pilot, type Action } from './pilot';

// 전투장까지 통과하는 대조군. 곁길에서는 짧은 직선 구간 때문에 대시를 더 늦게 쓴다.
export function planRush(optional: boolean) {
  const pilot = new Pilot();
  const { world, field, campaign, events } = pilot;
  const cadence = optional ? 6 : 4;
  const danger = optional ? 0.19 : 0.27;

  function sprint(point: Point, stop: number) {
    pilot.turn(point);
    const start = world.tick;
    while (pilot.distance(point) > stop) {
      assert(world.fighter.hp > 0 && world.tick - start < 2200, '돌파 실패 ' + world.tick);
      const bearing = Math.atan2(point.x - world.x, world.z - point.z);
      if (Math.cos(bearing - world.yaw) < 0.98) pilot.turn(point);
      const distance = pilot.distance(point);
      const threat = incoming(world);
      const { action, stamina, sprinting, polarity } = world.fighter;
      const near = field.enemies.some((e) => e.hp > 0 && pilot.distance(e) < 12);
      const urgent =
        threat.time < danger ||
        field.enemies.some(
          (e) => e.hp > 0 && pilot.distance(e) < 7 && (e.mode === 'rush' || e.mode === 'windup'),
        );
      const ready = action.kind === 'LOCOMOTION';
      if (urgent && sprinting && ready && stamina > 20) {
        // 질주 키를 떼고 다시 눌러 다음 대시를 시작한다.
        pilot.act(1, ['forward']);
        pilot.act(3, ['forward', 'dodge']);
        continue;
      }
      const hold: Action[] = ['forward'];
      const tap: Action[] = [];
      if (near && distance > 4) {
        if (urgent && ready && stamina > 20) hold.push('dodge');
        else if (urgent && ready && stamina > 7 && threat.color) {
          if (threat.color !== polarity) tap.push('switch');
          hold.push('guard');
        } else if (stamina > 90 || sprinting) hold.push('dodge');
      }
      pilot.act(Math.min(cadence, Math.max(1, Math.floor((distance - stop) * 6))), hold, tap);
    }
  }

  function run(path: number[]) {
    for (const [i, id] of path.entries()) {
      if (!i) continue;
      const site = field.layout.graph.sites[id]!;
      const crossing = field.traversal.sections.find(
        (c) => c.route.from.id === path[i - 1] && c.route.to === site,
      );
      if (crossing) {
        sprint(crossing.stones[0]!, 1);
        cross(pilot, crossing);
      }
      if (site.kind === 'monolith') return;
      const shrine = field.stones.find((s) => s.kind === site.kind);
      sprint(site, shrine ? 2.5 : 3);
      pilot.checkpoint();
      if (shrine) pilot.walk(shrine, 2);
    }
  }

  run(optional ? [0, 1, 2, 3, 4] : [0, 1, 3, 4]);
  assert(fight(pilot, field.monolith, 'range'), '돌파 후 선돌지기 격파 실패');
  pilot.walk(field.monolith.arena, 2);
  run([4, 5]);
  rest(pilot, ['vit', 'vit', 'vit', 'white']);
  run(optional ? [5, 6, 7, 8, 9] : [5, 6, 8, 9]);
  rest(pilot, ['vit']);
  assert(
    !events.some(
      (e) => e.type === 'DEFEATED' && field.enemies.some((enemy) => enemy.id === e.target),
    ),
    '도중에 일반 적을 처치했습니다.',
  );
  // 고정석에 복귀한 직후, 이전 전투장의 탄이 뒤따르던 사례를 감시한다.
  let landing = -Infinity;
  for (const e of events) {
    if (e.type === 'RETRY') landing = e.tick;
    if ('source' in e && e.damage > 0) assert(e.tick - landing >= 30, '복귀 직후 피격 ' + e.tick);
  }
  for (const style of ['counter', 'kite', 'parry', 'range', 'melee'] as const) {
    if (!world.fighter.hp) retry(pilot);
    if (fight(pilot, field.eclipse, style, 8)) break;
  }
  assert(campaign.data.ending && !campaign.data.echo);
  return { seed: world.seed, mode: world.mode, steps: pilot.steps };
}
