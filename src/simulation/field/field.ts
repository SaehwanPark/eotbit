import { shrinePoint, shrines } from '../../domain/progression/journey';
import { planHighland, type Highland } from '../../domain/world/highland';
import type { Site } from '../../domain/world/graph';
import { Terrain } from '../../domain/world/terrain';
import type { World } from '../worldRuntime';
import { FieldEnemy } from './fieldEnemy';
import { AttackOrder } from './attackOrder';
import { Monolith } from '../bosses/monolith';
import { Eclipse } from '../bosses/eclipse';
import type { Boss } from '../bosses/boss';

export class Field {
  readonly stones;
  readonly layout: Highland;
  readonly terrain: Terrain;
  readonly enemies: FieldEnemy[];
  readonly monolith: Monolith;
  readonly eclipse: Eclipse;
  current: Site;
  readonly cleared = new Set<number>();
  private readonly orders: AttackOrder[];

  constructor(seed: number) {
    this.layout = planHighland(seed);
    this.stones = shrines.map((kind) => ({ kind, ...shrinePoint(this.layout.graph, kind) }));
    this.terrain = new Terrain(this.layout.graph, this.layout.terrainSeed);
    const bySite = new Map<Site, AttackOrder>();
    for (const site of this.layout.graph.sites) {
      const count = this.layout.spawns.filter((spawn) => spawn.site === site).length;
      if (count > 6) bySite.set(site, new AttackOrder());
    }
    this.orders = Array.from(bySite.values());
    this.enemies = this.layout.spawns.map((s) => new FieldEnemy(s, bySite.get(s.site)));
    this.current = this.layout.graph.main[0]!;
    this.monolith = new Monolith(this.layout.graph.main.find((s) => s.kind === 'monolith')!);
    this.eclipse = new Eclipse(this.layout.graph.main.find((s) => s.kind === 'eclipse')!);
  }

  get boss(): Boss | null {
    return this.monolith.active ? this.monolith : this.eclipse.active ? this.eclipse : null;
  }

  reset() {
    this.cleared.clear();
    for (const order of this.orders) order.reset();
    this.current = this.layout.graph.main[0]!;
    for (const enemy of this.enemies) enemy.reset();
    this.monolith.reset();
    this.eclipse.reset();
  }

  get next() {
    const graph = this.layout.graph;
    return graph.main.find((site) => site.id > this.current.id);
  }

  canStand(x: number, z: number, radius = 0.45) {
    if (!this.terrain.walkable(x, z)) return false;
    for (const p of this.stones) {
      if ((p.x - x) ** 2 + (p.z - z) ** 2 < (radius + 0.72) ** 2) return false;
    }
    for (const p of this.layout.props) {
      if (Math.abs(p.x - x) > 3 || Math.abs(p.z - z) > 3) continue;
      if ((p.x - x) ** 2 + (p.z - z) ** 2 < (radius + p.radius) ** 2) return false;
    }
    return true;
  }

  move(world: World, previousX: number, previousZ: number) {
    // 절벽 쪽 가장자리만 따라가서 문을 통과하지 않고 다음 능선으로 건너가는 것을 막는다.
    if (
      !this.monolith.active &&
      !world.campaign!.data.bosses.monolith &&
      world.z < this.monolith.arena.z
    )
      world.z = previousZ;
    this.boss?.confine(world);
    if (!this.canStand(world.x, world.z)) {
      if (this.canStand(world.x, previousZ)) world.z = previousZ;
      else if (this.canStand(previousX, world.z)) world.x = previousX;
      else {
        world.x = previousX;
        world.z = previousZ;
      }
    }
    world.ground = this.terrain.getTerrainHeight(world.x, world.z);
  }

  update(world: World) {
    const { tick, x, z } = world;
    for (const site of this.layout.graph.sites) {
      if (Math.hypot(site.x - x, site.z - z) > site.flatRadius + 2) continue;
      if (this.current !== site) {
        this.current = site;
        world.emit({ type: 'ENTER_SITE', site: site.id, tick });
      }
      break;
    }
    const site = this.current;
    if (site.kind === 'monolith') this.monolith.tryEnter(world);
    if (site.kind === 'eclipse' && world.campaign!.data.bosses.monolith)
      this.eclipse.tryEnter(world);
    if (this.boss) {
      this.boss.think(world);
      return;
    }
    let alive = false;
    for (const enemy of this.enemies) {
      if (enemy.spawn.site === site && enemy.hp > 0) alive = true;
      enemy.think(world, this);
    }
    for (const order of this.orders) order.fire(world);
    if (!alive && (site.kind === 'arena' || site.kind === 'branch') && !this.cleared.has(site.id)) {
      this.cleared.add(site.id);
      world.emit({ type: 'ARENA_CLEARED', site: site.id, tick });
    }
  }
}
