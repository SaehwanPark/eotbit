import { spring } from '../../domain/progression/journey';
import type { Graph } from '../../domain/world/graph';
import { Flight } from '../flight';
import type { World } from '../worldRuntime';

export const rideTicks = 180;

function turn(from: number, to: number, weight: number) {
  const delta = to - from;
  return from + Math.atan2(Math.sin(delta), Math.cos(delta)) * weight;
}

export class Shortcut {
  readonly lower;
  readonly upper;
  private launch: { x: number; z: number; tick: number; yaw: number } | null = null;

  constructor(
    graph: Graph,
    readonly sky = false,
  ) {
    this.lower = spring(graph, sky ? 'entrance' : 'midpoint');
    this.upper = spring(graph, sky ? 'midpoint' : 'threshold');
  }

  get riding() {
    return this.launch !== null;
  }

  nearby(world: World, range = 2) {
    if (
      (!this.sky && world.field!.layout.generatorVersion !== 5) ||
      this.riding ||
      world.fighter.airborne ||
      world.field!.boss
    )
      return null;
    for (const point of [this.lower, this.upper])
      if (
        Math.abs(world.ground - point.y) <= 0.25 &&
        Math.hypot(world.x - point.x, world.z - point.z) <= range
      )
        return point;
    return null;
  }

  use(world: World) {
    const campaign = world.campaign!;
    const point = this.nearby(world);
    if (!point || !campaign.data.bosses.monolith) return false;
    const { tick, x, z, yaw } = world;
    if (point === this.upper && !campaign.data.shortcutOpen) {
      campaign.update({ shortcutOpen: true });
      world.emit({ type: 'SHORTCUT_OPEN', tick });
      return true;
    }
    if (point !== this.lower || !campaign.data.shortcutOpen) return false;
    world.barrage.clear();
    this.launch = { x, z, tick, yaw };
    world.locked = null;
    world.moving = false;
    world.fighter.airborne = true;
    world.flight = new Flight();
    world.flight.floor = -Infinity;
    world.emit({ type: 'SHORTCUT_START', tick });
    return true;
  }

  reset() {
    this.launch = null;
  }

  // 양쪽 비석에서 떨어진 고정된 비행 경로다. 도착해도 체크포인트와 전투 상태는 유지한다.
  advance(world: World) {
    const start = this.launch!;
    const end = this.upper;
    const t = Math.min(1, (world.tick - start.tick) / rideTicks);
    const f = t * t * (3 - 2 * t);
    const dx = end.x - start.x,
      dz = end.z - start.z;
    world.x = start.x + dx * f;
    world.z = start.z + dz * f;
    world.ground = this.lower.y + (end.y - this.lower.y) * f + 52 * t * (1 - t);
    const heading = turn(start.yaw, Math.atan2(dx, -dz), Math.min(1, t * 5));
    world.yaw = world.facing = turn(heading, end.yaw, Math.max(0, 5 * t - 4));
    if (t === 1) {
      this.reset();
      world.fighter.airborne = false;
      world.flight.floor = end.y;
      const field = world.field!;
      field.current = end.site;
      field.traversal.safe = { x: end.x, z: end.z, y: end.y };
      world.emit({ type: 'ENTER_SITE', site: end.site.id, tick: world.tick });
      world.emit({ type: 'SHORTCUT_ARRIVAL', tick: world.tick });
    }
    world.gait.advance(world, 0, 0);
    world.view.update(world);
  }
}
