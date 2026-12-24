import { reinforcements } from '../../domain/world/reinforcement';
import { Rift } from './rift';
import { riftZone, sealZ } from '../../domain/world/rift';
import { Clockwork } from './clockwork';
import { Snowfield } from './snow';
import { planPlains } from '../../domain/world/plains';
import { plainVersion } from '../../domain/progression/journey';
import { passages } from '../../domain/world/passages';
import { shrinePoint, shrines } from '../../domain/progression/journey';
import { planHighland, type Highland } from '../../domain/world/highland';
import { departure, type Site } from '../../domain/world/graph';
import { Terrain } from '../../domain/world/terrain';
import type { World } from '../worldRuntime';
import { Shortcut } from './shortcut';
import { Traversal } from './traversal';
import { FieldEnemy } from './fieldEnemy';
import { AttackOrder } from './attackOrder';
import { Twins } from '../bosses/twins';
import { Monolith } from '../bosses/monolith';
import { Noon } from '../bosses/noon';
import { FirstNight } from '../bosses/night';
import { Eclipse } from '../bosses/eclipse';
import type { Boss } from '../bosses/boss';

export class Field {
  readonly rift: Rift | null;
  readonly clockwork: Clockwork | null;
  readonly snow: Snowfield | null;
  readonly stones;
  readonly layout: Highland;
  readonly posts;
  readonly traversal: Traversal;
  readonly shortcut: Shortcut;
  readonly terrain: Terrain;
  readonly enemies: FieldEnemy[];
  readonly reserves: FieldEnemy[] = [];
  private readonly baseCount: number;
  deploy(hard: boolean) {
    this.enemies.length = this.baseCount;
    for (const e of this.reserves) {
      if (hard) {
        e.hp = e.maxHp;
        this.enemies.push(e);
      } else e.hp = 0;
    }
  }
  readonly exit;
  lastRelease = -Infinity;
  lastAbsorb = -Infinity;
  private pushedAt = -Infinity;
  private impulse = 0;
  private angle = 0;

  knockback(world: World, angle: number, distance: number) {
    if (world.tick - this.pushedAt < 60 || world.fighter.hp <= 0) return;
    this.pushedAt = world.tick;
    this.angle = angle;
    this.impulse = distance;
    world.emit({ type: 'KNOCKBACK', tick: world.tick, distance });
  }

  slide(world: World) {
    if (this.impulse <= 0) return;
    const { x, z } = world;
    const step = Math.min(this.impulse, 0.21);
    world.x += Math.sin(this.angle) * step;
    world.z -= Math.cos(this.angle) * step;
    this.move(world, x, z);
    this.impulse = world.x === x && world.z === z ? 0 : this.impulse - step;
  }

  readonly twins: Twins | null;
  readonly monolith: Monolith;
  readonly eclipse: Eclipse;
  readonly night: FirstNight | null;
  readonly noon: Noon | null;
  current: Site;
  readonly cleared = new Set<number>();
  private readonly orders: AttackOrder[];

  constructor(seed: number, version?: number, stage = 1) {
    this.layout = version === plainVersion ? planPlains(seed, stage) : planHighland(seed);
    this.rift = stage === 7 ? new Rift() : null;
    this.clockwork = stage === 5 ? new Clockwork() : null;
    this.snow = stage === 4 ? new Snowfield() : null;
    this.stones = shrines.map((kind) => ({ kind, ...shrinePoint(this.layout.graph, kind) }));
    this.shortcut = new Shortcut(this.layout.graph, stage === 6);
    this.terrain = new Terrain(this.layout.graph, this.layout.terrainSeed, stage);
    const bySite = new Map<Site, AttackOrder>();
    for (const site of this.layout.graph.sites) {
      const count = this.layout.spawns.filter((spawn) => spawn.site === site).length;
      if (count > 6) bySite.set(site, new AttackOrder());
    }
    this.orders = Array.from(bySite.values());
    this.enemies = this.layout.spawns.map(
      (s) => new FieldEnemy(s, bySite.get(s.site), seed, stage),
    );
    this.traversal = new Traversal(this);
    this.posts = passages(
      this.layout.graph,
      this.terrain,
      this.traversal.sections,
      this.layout.spawns,
    ).filter(
      (p) =>
        (stage !== 7 || p.z > -138 || p.z < -273) &&
        (stage !== 5 || p.z < -47) &&
        (stage !== 4 || p.z < -125),
    );
    for (const post of this.posts) this.enemies.push(new FieldEnemy(post, undefined, seed, stage));
    this.baseCount = this.enemies.length;
    if (stage === 1 && version === plainVersion) {
      for (const spawn of reinforcements(this.layout.spawns, this.baseCount)) {
        const enemy = new FieldEnemy(spawn, bySite.get(spawn.site), seed, stage);
        enemy.hp = 0;
        this.reserves.push(enemy);
      }
    }
    for (const e of this.enemies) e.ground = Math.max(e.ground, this.traversal.terraceHeight(e));
    this.current = this.layout.graph.main[0]!;
    this.twins = stage === 7 ? new Twins(this.layout.graph.sites[4]!) : null;
    this.monolith =
      this.twins ??
      new Monolith(
        this.layout.graph.main.find((s) => s.kind === 'monolith')!,
        stage,
      );
    this.exit = departure(this.layout.graph, this.monolith.arena);
    this.noon = stage === 7 ? new Noon(this.layout.graph.sites[10]!, 7) : null;
    this.night = stage === 7 ? new FirstNight(this.layout.graph.sites[10]!) : null;
    this.eclipse =
      this.noon ??
      new Eclipse(
        this.layout.graph.main.find((s) => s.kind === 'eclipse')!,
        stage,
      );
  }

  get boss(): Boss | null {
    return this.monolith.active
      ? this.monolith
      : this.eclipse.active
        ? this.eclipse
        : this.night?.active
          ? this.night
          : null;
  }

  reset(tick = 0) {
    this.lastRelease = this.lastAbsorb = -Infinity;
    this.impulse = 0;
    this.pushedAt = -Infinity;
    this.cleared.clear();
    this.shortcut.reset();
    this.snow?.reset();
    this.clockwork?.reset();
    this.rift?.reset();
    for (const order of this.orders) order.reset();
    this.current = this.layout.graph.main[0]!;
    for (const enemy of this.enemies) enemy.reset(tick);
    this.monolith.reset();
    this.eclipse.reset();
    this.night?.reset();
  }

  get next() {
    const graph = this.layout.graph;
    if (this.snow) return graph.main[graph.main.indexOf(this.current) + 1];
    return graph.main.find((site) => site.id > this.current.id);
  }

  canStand(x: number, z: number, radius = 0.45) {
    return (
      this.terrain.walkable(x, z) && !this.traversal.gap({ x, z }) && this.clearAt(x, z, radius)
    );
  }

  private clearAt(x: number, z: number, radius = 0.45) {
    if (this.traversal.blockedAt({ x, z }, radius)) return false;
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
    if (this.rift && !world.campaign!.data.mirror && world.z < sealZ) {
      world.z = previousZ;
    }
    if ((this.shortcut.sky || this.rift) && this.traversal.active) {
      const c = this.traversal.active;
      if (world.ground < c.stones[0]!.y - 0.25 && !this.traversal.gap(world, c)) {
        world.x = previousX;
        world.z = previousZ;
      }
    }
    if (this.snow) {
      const data = world.campaign!.data;
      if (
        (world.z < -118 && (!data.bosses.monolith || data.seals?.length !== 3)) ||
        (((world.x >= 62 && previousX < 62) || (world.x < 62 && previousX >= 62)) &&
          world.fighter.polarity !== 'black') ||
        (world.x > 39 && world.x < 81 && Math.abs(world.z + 54) > 3.5)
      ) {
        world.x = previousX;
        world.z = previousZ;
      }
    }
    // 절벽 쪽 가장자리만 따라가서 문을 통과하지 않고 다음 능선으로 건너가는 것을 막는다.
    if (!this.monolith.active && !world.campaign!.data.bosses.monolith) {
      const { ux, uz } = this.exit,
        arena = this.monolith.arena;
      const dx = world.x - arena.x,
        dz = world.z - arena.z;
      if (
        dx * ux + dz * uz >= arena.flatRadius - 1 &&
        dx * ux + dz * uz < arena.flatRadius + 10 &&
        Math.abs(dx * uz - dz * ux) < 15
      ) {
        world.x = previousX;
        world.z = previousZ;
      }
    }
    this.boss?.confine(world);
    const allowed = (x: number, z: number) =>
      (this.layout.generatorVersion !== plainVersion ||
        this.clockwork?.causeway(world, { x, z }) ||
        this.eclipse.onSummit({ x, z }, world.ground) ||
        this.terrain.walkable(x, z)) &&
      (this.layout.stageId !== 2 || this.terrain.getTerrainHeight(x, z) <= world.ground + 0.22) &&
      this.clearAt(x, z) &&
      (!this.traversal.overShelf({ x: previousX, z: previousZ }) ||
        !this.terrain.walkable(x, z) ||
        this.terrain.getTerrainHeight(x, z) <= world.ground + 0.2) &&
      (this.current.kind !== 'entrance' ||
        this.clockwork?.causeway(world, { x, z }) ||
        z < this.current.z - this.current.flatRadius ||
        this.terrain.walkable(x, z)) &&
      (this.traversal.terraceHeight({ x, z }) <= world.ground + 0.25 ||
        this.traversal.deck({ x, z }) >= world.ground + 2.05 ||
        world.ground < this.terrain.getTerrainHeight(x, z) - 0.2);
    if (!allowed(world.x, world.z)) {
      if (allowed(world.x, previousZ)) world.z = previousZ;
      else if (allowed(previousX, world.z)) world.x = previousX;
      else {
        world.x = previousX;
        world.z = previousZ;
      }
    }
  }

  onApproach(world: World) {
    for (const post of this.posts) {
      if ((post.x - world.x) ** 2 + (post.z - world.z) ** 2 < (post.site.flatRadius + 3) ** 2)
        return true;
    }
    return false;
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
    if (this.layout.stageId === 3 || this.layout.stageId === 7) {
      const f = world.fighter;
      if (f.action.kind === 'RELEASE_MELEE' || f.action.kind === 'RELEASE_RANGED')
        this.lastRelease = f.started;
      if (
        f.defenseAt === tick - 1 &&
        f.defenseAt >= (this.rift?.enteredAt ?? -Infinity) &&
        f.lastDefense?.includes('ABSORB')
      )
        this.lastAbsorb = tick;
      const lamp = this.layout.graph.sites[3]!;
      if (
        this.layout.stageId === 3 &&
        !world.campaign!.data.lamp &&
        Math.hypot(x - lamp.x, z - lamp.z) < 11
      )
        world.campaign!.update({ lamp: true });
    }
    if (world.campaign!.sunsetAt !== null || world.campaign!.data.ending) return;
    const site = this.current;
    if (site.kind === 'monolith' && (!this.snow || (world.campaign!.data.seals?.length ?? 0) >= 2))
      this.monolith.tryEnter(world);
    if (
      site.kind === 'eclipse' &&
      world.campaign!.data.bosses.monolith &&
      (!this.snow || world.campaign!.data.seals?.length === 3)
    )
      (this.night && world.campaign!.data.night ? this.night : this.eclipse).tryEnter(world);
    if (this.boss) {
      if (this.layout.stageId === 2)
        this.boss.ground = this.terrain.getTerrainHeight(this.boss.x, this.boss.z);
      this.boss.think(world);
      this.clockwork?.hand(world);
      return;
    }
    for (const enemy of this.enemies) {
      if (this.rift && riftZone(enemy.spawn.site) !== this.rift.zone) continue;
      enemy.think(world, this);
    }
    for (const order of this.orders) order.fire(world);
  }

  checkClear(world: World) {
    const site = this.current;
    if ((site.kind !== 'arena' && site.kind !== 'branch') || this.cleared.has(site.id)) return;
    if (!this.enemies.some((e) => e.spawn.site === site && e.hp > 0)) {
      this.cleared.add(site.id);
      world.emit({ type: 'ARENA_CLEARED', site: site.id, tick: world.tick });
    }
  }
}
