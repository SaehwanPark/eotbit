import assert from 'node:assert/strict';
import { onRoute } from '../../../src/domain/world/graph';
import { Pilot } from './pilot';
import { cross, travel } from './encounter';
import { enter } from './boss';
import { rideTicks } from '../../../src/simulation/field/shortcut';
import { climb, reachMidpoint, planJourney, reachThreshold, rest, retry } from './journey';

function missBridge(pilot: Pilot) {
  const bridge = pilot.field.traversal.sections[0]!;
  pilot.walk(bridge.stones[0]!, 0.2);
  pilot.turn(bridge.stones[1]!);
  pilot.act(15);
  pilot.act(23, ['forward']);
  pilot.act(50);
  assert.equal(pilot.field.traversal.standing?.stone, bridge.stones[0]);
  pilot.checkpoint(true);
}

function approach(pilot: Pilot) {
  const { field } = pilot;
  travel(pilot, 0, 1);
  travel(pilot, 1, 3);
  pilot.walk(field.layout.graph.sites[3]!, 2);
  cross(
    pilot,
    field.traversal.sections.find((s) => s.route.to === field.monolith.arena)!,
  );
  enter(pilot, field.monolith);
}
function fall(pilot: Pilot) {
  for (let i = 0; i < 360 && pilot.world.fighter.hp > 0; i++)
    pilot.act(10, i < 45 ? ['guard'] : []);
  assert.equal(pilot.world.fighter.hp, 0);
  pilot.act(60);
  pilot.checkpoint(true);
  retry(pilot);
}

// 같은 본선 입력을 공유하되 확인할 지점 뒤의 입력은 보내지 않는다.
function until(match: (state: Pilot['checkpoints'][number]) => boolean) {
  const { steps, checkpoints } = planJourney(false);
  const mark = checkpoints.find(match);
  assert(mark, '본선 확인 지점이 없습니다.');
  return steps.slice(0, mark.length);
}

function reload(pilot: Pilot) {
  const restored = new Pilot(pilot.campaign.snapshot());
  restored.act(1);
  restored.steps[0]!.reload = true;
  restored.checkpoint(true);
  return restored;
}

function shortcut() {
  const start = reachMidpoint(false);
  start.walk(start.field.shortcut.lower, 0.2);
  start.act(1, [], ['interact']);
  start.checkpoint(true);
  assert(!start.field.shortcut.riding && !start.campaign.data.shortcutOpen);

  const before = reload(start);
  climb(before, false);
  before.walk(before.field.shortcut.upper, 0.2);
  before.act(1);
  before.checkpoint(true);
  const walk = before.world.tick - 1;
  before.act(1, [], ['interact']);
  assert(before.campaign.data.shortcutOpen);
  before.checkpoint(true);

  const after = reload(before);
  const { field, campaign, world } = after;
  assert(campaign.data.shortcutOpen && field.current === field.shortcut.lower.site);
  after.walk(field.shortcut.lower, 0.2);
  after.act(1);
  after.checkpoint(true);
  after.act(1, [], ['interact']);
  after.act(rideTicks / 2);
  assert(field.shortcut.riding && world.fighter.airborne);
  after.checkpoint(true);
  after.act(rideTicks / 2);
  after.checkpoint(true);
  assert(after.distance(field.shortcut.upper) < 0.2 && !world.fighter.airborne);
  const fly = world.tick - 1;
  assert(fly < walk);
  console.error({
    walk,
    combat: before.time.combat,
    platform: before.time.platform,
    travel: walk - before.time.platform - before.time.combat,
    fly,
    saved: walk - fly,
  });
  return [...start.steps, ...before.steps, ...after.steps];
}

export function planCheckpoint(name: string) {
  if (name === 'shortcut') return shortcut();
  if (name === 'eclipse') return planJourney(true).steps;
  if (name === 'monolith') return until((s) => s.checkpoint === 'midpoint');
  if (name === 'formation') return until((s) => s.site === 6 && s.cleared);
  if (name === 'eclipse-fall') {
    // 본선 AI가 첫 시도에 성공해도 문 밖 회수 검증은 별도로 진행한다.
    const pilot = reachThreshold(false);
    enter(pilot, pilot.field.eclipse);
    fall(pilot);
    enter(pilot, pilot.field.eclipse);
    return pilot.steps;
  }
  const p = new Pilot();
  const { world, field } = p;
  const bridge = field.traversal.sections[0]!;
  const one = field.layout.graph.main[1]!;
  if (name === 'bridge-retry') {
    for (let i = 1; i <= 8; i++) {
      missBridge(p);
      assert.equal(world.fighter.hp, Math.max(1, 100 - i * 15));
    }
    cross(p, bridge);
  } else if (name === 'monolith-fall') {
    approach(p);
    fall(p);
    approach(p);
  } else if (name === 'field-leash') {
    cross(p, bridge);
    p.walk(one, 17);
    p.act(20);
    p.checkpoint(true);
    cross(p, bridge, true);
    p.walk({ x: 0, z: -14 }, 0.4);
    p.act(330);
    p.checkpoint(true);
    cross(p, bridge);
    p.walk(one, 16);
    p.act(30);
  } else {
    travel(p, 0, 1);
    if (name === 'corridor') {
      p.walk(one, 2.7);
      const c = field.traversal.sections.find((s) => s.kind === 'resonance')!;
      p.walk(c.stones[0]!, 0.3);
      if (world.fighter.polarity === 'white') p.act(20, [], ['switch']);
      p.turn(c.stones[1]!);
      p.act(42, ['forward'], ['jump']);
      p.act(50);
      p.checkpoint(true);
      assert(p.events.some((e) => e.type === 'RETRY' && e.optional));
      assert.equal(p.campaign.data.kills, 3);
      cross(p, c);
      cross(p, c, true);
      cross(p, c);
      assert.equal(p.events.filter((e) => e.type === 'CORRIDOR_REWARD').length, 1);
    } else if (name === 'shrine-echo') {
      cross(p, bridge, true);
      p.walk({ x: 0, z: 3 }, 1);
      rest(p, ['vit']);
      cross(p, bridge);
      p.walk(one, 17);
      fall(p);
      const before = p.campaign.snapshot();
      missBridge(p);
      assert.deepEqual(p.campaign.snapshot(), before);
      cross(p, bridge);
      p.walk(p.campaign.data.echo!, 1);
      p.act(1);
      p.checkpoint(true);
    } else if (name === 'underpass') {
      travel(p, 1, 3);
      const t = field.traversal.terraces[0]!;
      p.walk(t.archer.spawn.site, 1);
      p.walk(t.wind, 0.3);
      p.turn(t);
      p.act(45, ['forward']);
      assert.equal(field.traversal.layer(world, world.ground), 'lower');
      p.checkpoint(true);
      p.act(15, [], ['jump']);
      assert(world.fighter.airborne && world.ground < t.y - 1.8);
      p.checkpoint(true);
      p.act(35);
      assert.equal(field.traversal.layer(world, world.ground), 'lower');
      p.walk(t.wind, 0.2);
      p.turn(t);
      p.act(38, ['forward'], ['jump']);
      p.act(25);
      assert.equal(field.traversal.layer(world, world.ground), 'upper');
      p.checkpoint(true);
      p.act(68, ['back']);
      assert(!world.fighter.airborne && Math.abs(world.ground - (t.y - 3.15)) < 0.1);
      p.checkpoint(true);
    } else if (name === 'wind') {
      // 적 무리를 먼저 정리하지 않고 기류에서 사수까지 직접 뛰어든다.
      const t = field.traversal.terraces[0]!;
      const route = field.layout.graph.routes.find(
        (r) => r.from === one && r.to === t.archer.spawn.site,
      )!;
      p.walk(one, 2.7);
      cross(
        p,
        field.traversal.sections.find((s) => s.route === route)!,
      );
      p.act(20, [], ['heal']);
      p.walk(onRoute(route, 0.77), 1);
      // 적 무리를 대시로 지나고 기류 직전에는 걸어서 공중 공격의 스태미나를 남긴다.
      p.walk(t.wind, 20);
      p.turn(t.wind);
      p.act(90, ['forward', 'dodge']);
      p.walk(t.wind, 0.45);
      p.turn(t);
      p.act(16, [], world.fighter.polarity === t.archer.polarity ? ['switch'] : []);
      p.checkpoint(true);
      p.act(34, ['forward'], ['jump']);
      p.checkpoint(true);
      p.act(7, [], ['attack']);
      assert(world.fighter.airborne && t.archer.hp === 0, '석단 사수 공중 처치 실패');
      p.checkpoint(true);
      p.act(29);
      assert(Math.abs(world.ground - t.y) < 0.1, '석단 착지 실패');
    } else assert.equal(name, 'field-trio');
  }
  return p.steps;
}
