import { skyPass, skyCrossings, gust, ruin } from '../../domain/world/sky';
import { episodeFloor } from '../../domain/world/episodeFloor';
import { plainVersion } from '../../domain/progression/journey';
import {
  coordinates,
  planCrossings,
  stoneAt,
  type Crossing,
  type Stone,
} from '../../domain/world/crossings';
import { roadRadius, walkMargin } from '../../domain/world/connections';
import { obstruction, wall } from '../../domain/world/ruins';
import type { Echo } from '../../domain/progression/journey';
import type { Point } from '../../domain/world/graph';
import type { Polarity } from '../../domain/combat/polarity';
import type { World } from '../worldRuntime';
import type { Field } from './field';
import { Flight, landingTolerance } from '../flight';

export function supports(stone: Stone, color: Polarity, age: number) {
  if (stone.kind === 'fragile') return age < 65 || age >= 245;
  return (stone.kind !== 'white' && stone.kind !== 'black') || stone.kind === color;
}

interface Footing extends Point {
  y: number;
}
interface Support {
  section: Crossing;
  stone: Stone;
}

export class Traversal {
  readonly sections;
  readonly shelf;
  overShelf(p: Point) {
    return (
      this.field.layout.generatorVersion !== plainVersion &&
      Math.abs(p.x - this.shelf.x) <= 4 &&
      Math.abs(p.z - this.shelf.z) <= 5
    );
  }
  readonly broken = new Map<Stone, number>();
  readonly terraces;
  standing: Support | null = null;
  active: Crossing | null = null;
  safe: Footing = { x: 0, z: 5, y: 0 };
  private lost: Crossing | null = null;
  private sequence = 0;
  rewardedAt = -Infinity;
  constructor(private readonly field: Field) {
    const { layout, terrain } = field;
    this.sections = field.rift
      ? [
          skyPass(
            layout.graph.routes.find((r) => r.to.id === 4)!,
            terrain,
            'steps',
            ['fixed', 'white', 'black', 'white', 'fixed'],
            '뒤집힌 유적',
          ),
        ]
      : layout.stageId === 6
        ? skyCrossings(layout.graph.routes, terrain)
        : layout.generatorVersion === plainVersion
          ? []
          : planCrossings(layout.graph, terrain, layout.crossingSeed);
    const arenas = layout.graph.main.filter((s) => s.kind === 'arena');
    const cliff = arenas[2]!;
    this.shelf = { x: cliff.x - cliff.flatRadius - 3, z: cliff.z + 4, y: cliff.elevation - 3.15 };
    this.terraces = layout.terraces.map((spawn) => {
      const archer = field.enemies.find((e) => e.spawn === spawn)!;
      const { x, z, site } = spawn;
      const d = Math.hypot(x - site.x, z - site.z);
      const ux = (x - site.x) / d,
        uz = (z - site.z) / d;
      return {
        x,
        z,
        ux,
        uz,
        archer,
        y: site.elevation + 3.15,
        wind: { x: x - ux * 3.75, z: z - uz * 3.75 },
      };
    });
  }
  reset(world: World) {
    this.standing = this.active = this.lost = null;
    this.sequence = 0;
    this.broken.clear();
    this.safe = { x: world.x, z: world.z, y: world.ground };
    this.rewardedAt = -Infinity;
    for (const e of this.field.enemies)
      e.ground =
        this.field.layout.stageId === 2
          ? this.field.terrain.getTerrainHeight(e.x, e.z)
          : Math.max(e.ground, this.terraceHeight(e));
  }
  // 사수 다리 아래는 원래 높이맵을 유지한다. 경사로와 옆 계단은 속이 찬 석재다.
  deck(p: Point) {
    for (const t of this.terraces) {
      const { along, side } = coordinates(t, p);
      if (Math.abs(side) <= 1.75 && Math.abs(along) <= 1.8) return t.y;
    }
    return -Infinity;
  }
  layer(p: Point, feet: number): Echo['layer'] {
    const top = this.deck(p);
    if (!Number.isFinite(top)) return undefined;
    return feet < top - 0.25 ? 'lower' : 'upper';
  }
  echoHeight(p: Pick<Echo, 'x' | 'z' | 'layer'>) {
    if (this.overShelf(p) && !this.field.terrain.walkable(p.x, p.z)) return this.shelf.y;
    if (p.layer === 'lower') return this.field.terrain.getTerrainHeight(p.x, p.z);
    const c = this.section(p);
    const fixed = c?.stones.find(
      (s) => s.kind === 'fixed' && Math.hypot(s.x - p.x, s.z - p.z) < 0.1,
    );
    return (
      fixed?.y ?? Math.max(this.field.terrain.getTerrainHeight(p.x, p.z), this.terraceHeight(p))
    );
  }

  restoreEcho(world: World) {
    const echo = world.campaign?.localEcho;
    if (!echo) return;
    const c = this.section(echo);
    if (
      !c ||
      c.stones.some((s) => s.kind === 'fixed' && Math.hypot(s.x - echo.x, s.z - echo.z) < 0.1)
    )
      return;
    const entry = c.stones[0]!;
    world.campaign?.update({ echo: { ...echo, x: entry.x, z: entry.z, amount: echo.amount } });
  }

  wind(p: World) {
    if (this.field.layout.stageId === 6 || this.field.rift) {
      if (this.active) {
        const { vent, y } = ruin(this.active);
        if (Math.abs(p.ground - y) < 0.25 && Math.hypot(p.x - vent.x, p.z - vent.z) <= 1.35)
          return true;
      }
      const boss = this.field.eclipse;
      if (boss.crossing && Math.hypot(boss.vent.x - p.x, boss.vent.z - p.z) < 3) return true;
    }
    if (this.standing?.stone.updraft) return true;
    if (this.overShelf(p) && Math.hypot(this.shelf.x - p.x, this.shelf.z - p.z) <= 1.45)
      return true;
    return this.terraces.some((t) => Math.hypot(t.wind.x - p.x, t.wind.z - p.z) <= 1.45);
  }
  // 석단 아래에는 원래 초원이 있다. 모서리에서 걸어 나가면 그 지면까지 떨어진다.
  terraceHeight(p: Point) {
    for (const t of this.terraces) {
      if (Math.abs(t.x - p.x) > 7 || Math.abs(t.z - p.z) > 7) continue;
      const { along, side } = coordinates(t, p);
      if (Math.abs(side) <= 1.75 && Math.abs(along) <= 1.8) return t.y;
      if (Math.abs(side) <= 1.5 && along > 1.8 && along <= 6.8) return t.y - (along - 1.8) * 0.63;
      if (Math.abs(along) < 1.25 && side > 1.75 && side <= 5.35)
        return t.y - (side <= 3.55 ? 1.05 : 2.1);
    }
    return -Infinity;
  }

  blockedAt(p: Point, radius = 0.35) {
    for (const t of this.terraces) {
      if (Math.abs(t.x - p.x) > 9 || Math.abs(t.z - p.z) > 9) continue;
      const { along, side } = coordinates(t, p);
      const w = wall(t);
      if (Math.abs(along + 3.6) < w.half + radius && Math.abs(side + 3.8) < w.width + radius)
        return true;
    }
    return false;
  }

  trace(x: number, y: number, z: number, bx: number, by: number, bz: number) {
    let first = 1;
    // 평원의 선돌은 카메라와 탄, 빔에 같은 가림 경계를 쓴다.
    if (this.field.layout.generatorVersion === plainVersion) {
      const dx = bx - x,
        dz = bz - z,
        len = dx * dx + dz * dz;
      for (const p of this.field.layout.props) {
        if (
          !p.pillar ||
          len === 0 ||
          Math.abs(p.x - x) > Math.abs(dx) + 1 ||
          Math.abs(p.z - z) > Math.abs(dz) + 1
        )
          continue;
        const u = p.x - x,
          v = p.z - z;
        const mid = (u * dx + v * dz) / len;
        const chord = p.radius ** 2 - (u - mid * dx) ** 2 - (v - mid * dz) ** 2;
        if (chord < 0) continue;
        const half = Math.sqrt(chord / len);
        const t = Math.max(0, mid - half);
        if (mid + half < 0 || t >= first) continue;
        const height = y + (by - y) * t - this.field.terrain.getTerrainHeight(p.x, p.z);
        if (height >= 0 && height <= p.height * 0.86) first = t;
      }
    }
    for (const t of this.terraces) {
      if (
        t.x < Math.min(x, bx) - 8 ||
        t.x > Math.max(x, bx) + 8 ||
        t.z < Math.min(z, bz) - 8 ||
        t.z > Math.max(z, bz) + 8
      )
        continue;
      first = Math.min(first, obstruction(t, x, y, z, bx, by, bz));
    }
    return first;
  }

  clear(a: Point & { ground: number }, b: Point & { ground: number; lift?: number }) {
    return this.trace(a.x, a.ground + 1.1, a.z, b.x, b.ground + (b.lift ?? 0) + 1.1, b.z) === 1;
  }

  section(p: Point) {
    for (const c of this.sections) {
      const reach = c.extent + 4;
      if (Math.abs(p.x - c.x) > reach || Math.abs(p.z - c.z) > reach) continue;
      const { along, side } = coordinates(c, p);
      // 아래 도로의 협곡이 옆에 지나가는 상층 경사로까지 자르지 않는다.
      if (Math.abs(side) <= roadRadius + walkMargin && Math.abs(along) <= c.extent + 1.45) return c;
    }
    return null;
  }
  gap(p: Point, c = this.section(p)) {
    return !!c && Math.abs(coordinates(c, p).along) < c.extent - 0.38;
  }
  age(s: Stone, tick: number) {
    return tick - (this.broken.get(s) ?? Infinity);
  }
  carry(world: World) {
    if (
      this.field.layout.stageId === 6 &&
      this.active?.kind === 'steps' &&
      world.fighter.airborne &&
      world.ground > ruin(this.active).y + 2
    ) {
      const wind = gust(world.tick);
      if (wind.gusting) world.x += wind.direction * 0.065;
    }
    if (!this.standing) return;
    const { section: c, stone: s } = this.standing;
    if (!supports(s, world.fighter.polarity, this.age(s, world.tick))) return;
    const a = stoneAt(c, s, world.tick - 1),
      b = stoneAt(c, s, world.tick);
    world.x += b.x - a.x;
    world.z += b.z - a.z;
    world.ground += b.y - a.y;
  }
  // 발판 밑을 통과한 뒤 검을 바꿔도 다시 위로 끌려오지 않는다.
  private probe(world: World, c: Crossing, p: Point, landing = false) {
    for (const s of c.stones) {
      if (!supports(s, world.fighter.polarity, this.age(s, world.tick))) continue;
      const center = stoneAt(c, s, world.tick);
      // 발은 아직 직전 틱 높이다. 그 사이에 상승한 돌이 발을 지나쳐도 착지한다.
      const before = landing && s.kind === 'lift' ? stoneAt(c, s, world.tick - 1).y : center.y;
      if (world.ground < before - (world.fighter.airborne ? 1e-7 : 0.25)) continue;
      const { along, side } = coordinates({ ...center, ux: c.ux, uz: c.uz }, p);
      const da = Math.sign(along) * Math.max(0, Math.abs(along) - s.half);
      const db = Math.sign(side) * Math.max(0, Math.abs(side) - s.width);
      if (Math.hypot(da, db) > (landing ? 0.15 : 0) + 1e-7) continue;
      return { section: c, stone: s, y: center.y, da, db };
    }
    return null;
  }
  // 지면파를 표시할 때에도 같은 발판, 단차와 협곡을 사용한다. 빈 공간에는 파면이 없다.
  surface(world: World, p: Point, origin?: Point & { ground: number }) {
    if (this.field.eclipse.onSummit(p, origin?.ground ?? world.ground))
      return this.field.eclipse.summit.elevation;
    const support =
      this.field.rift?.support(p) ??
      this.field.clockwork?.support(world, p) ??
      episodeFloor(this.field.layout.stageId, p, world.fighter.polarity);
    if (support) return support.height;
    const c = this.section(p);
    const hit = c && this.probe(world, c, p);
    if (hit) return hit.y;
    const base = this.terrainHeight(p, c);
    const top = this.terraceHeight(p);
    if (!origin) return Math.max(base, top);
    const ground = this.deck(p) - origin.ground > 1.8 ? base : Math.max(base, top);
    return Math.abs(origin.ground - ground) <= 1.8 && this.clear(origin, { ...p, ground })
      ? ground
      : -Infinity;
  }
  private terrainHeight(p: Point, c: Crossing | null) {
    const terrain = this.field.terrain;
    if ((this.field.layout.stageId === 6 || this.field.rift) && c && this.gap(p, c)) {
      const shelf = ruin(c);
      if (Math.abs(coordinates(c, p).side) <= shelf.width) return shelf.y;
    }
    if (this.overShelf(p) && !terrain.walkable(p.x, p.z)) return this.shelf.y;
    return !terrain.walkable(p.x, p.z) || this.gap(p, c)
      ? -Infinity
      : terrain.getTerrainHeight(p.x, p.z);
  }
  private touch(world: World, hit: Support) {
    const { section, stone } = hit;
    const index = section.stones.indexOf(stone);
    if (stone.kind === 'fragile' && (!this.broken.has(stone) || this.age(stone, world.tick) >= 245))
      this.broken.set(stone, world.tick);
    if (stone.kind === 'fixed') this.safe = { x: stone.x, z: stone.z, y: stone.y };
    if (section.kind !== 'resonance') return;
    if (index === 0) this.sequence = 0;
    else if (index === this.sequence + 1) this.sequence = index;
    else if (index !== this.sequence) this.sequence = 0;
    const campaign = world.campaign!;
    if (this.sequence === 4 && !campaign.data.corridorClaimed) {
      world.rewards.resonance += 500;
      campaign.update({ corridorClaimed: true });
      this.rewardedAt = world.tick;
      world.emit({ type: 'CORRIDOR_REWARD', tick: world.tick, amount: 500 });
    }
  }
  private retry(world: World, c: Crossing | null) {
    const f = world.fighter;
    const damage = c?.optional ? 0 : Math.max(0, Math.min(f.hp - 1, f.stats.maxHp * 0.15));
    f.hp -= damage;
    world.x = this.safe.x;
    world.z = this.safe.z;
    world.ground = this.safe.y;
    world.flight = new Flight();
    world.flight.floor = world.ground;
    f.land('retry');
    this.lost = null;
    this.sequence = 0;
    if (c) for (const s of c.stones) this.broken.delete(s);
    world.emit({ type: 'RETRY', tick: world.tick, optional: c?.optional ?? false, damage });
  }
  advance(world: World) {
    const terrain = this.field.terrain;
    const c = this.section(world);
    const landing = world.fighter.airborne && !world.flight.rising;
    const hit = c ? this.probe(world, c, world, landing) : null;
    const support =
      this.field.rift?.support(world) ??
      this.field.clockwork?.support(world, world) ??
      episodeFloor(this.field.layout.stageId, world, world.fighter.polarity);
    const base = this.field.eclipse.onSummit(world, world.ground)
      ? this.field.eclipse.summit.elevation
      : (support?.height ?? this.terrainHeight(world, c));
    const upper = this.terraceHeight(world);
    // 수평 이동 뒤 오르막이 직전 발 높이를 지나도 비행의 착지 범위 안이면 받친다.
    const deck = this.deck(world);
    const limit = world.ground + (world.fighter.airborne ? 1e-7 : 0.25);
    const slopeLimit = landing ? world.ground + landingTolerance : limit;
    // 상판 아래를 지나는 발은 위층에 붙이지 않는다.
    const upperLimit = Number.isFinite(deck) ? limit : slopeLimit;
    const floor =
      hit?.y ??
      Math.max(base <= slopeLimit ? base : -Infinity, upper <= upperLimit ? upper : -Infinity);
    if (c && this.active !== c) {
      // 발판에 들어간 뒤에는 직전 전투장의 늦은 탄이 이륙과 재시도 지점을 덮지 않는다.
      world.barrage.clear();
      const edge = coordinates(c, world).along > 0 ? c.stones.at(-1)! : c.stones[0]!;
      this.safe = { x: edge.x, z: edge.z, y: edge.y };
      this.sequence = 0;
    }
    if (!world.fighter.airborne || c) this.lost = c ?? this.active;
    this.active = c;
    const previous = this.standing?.stone;
    const lostSupport =
      !!previous && !supports(previous, world.fighter.polarity, this.age(previous, world.tick));
    const inAir = world.fighter.airborne;
    world.flight.advance(
      world,
      floor,
      lostSupport || !!(support && !Number.isFinite(support.height)),
      world.ground < deck - 0.25 ? deck - 2.05 : Infinity,
    );
    if (world.fighter.airborne) {
      this.standing = null;
      if (!Number.isFinite(floor) && world.ground < this.safe.y - 4.5) {
        if (this.lost || support) this.retry(world, this.lost);
        else {
          world.emit({ type: 'CLIFF_FALL', tick: world.tick });
          world.fighter.hp = 0;
        }
      }
      return;
    }
    if (inAir && this.safe.y - world.ground > 1.9)
      world.emit({ type: 'LOWER_LANDING', tick: world.tick, drop: this.safe.y - world.ground });
    this.lost = null;
    if (hit && this.standing?.stone !== hit.stone) {
      world.x -= hit.da * hit.section.ux - hit.db * hit.section.uz;
      world.z -= hit.da * hit.section.uz + hit.db * hit.section.ux;
      this.touch(world, hit);
    }
    this.standing = hit;
    if (
      !c &&
      (!support || support.fixed) &&
      (support?.fixed ||
        terrain.edgeDistance(world.x, world.z) < 0.45 ||
        (this.overShelf(world) && world.ground === this.shelf.y))
    )
      this.safe = { x: world.x, z: world.z, y: world.ground };
  }
}
