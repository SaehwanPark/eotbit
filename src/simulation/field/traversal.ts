import {
  coordinates,
  planCrossings,
  stoneAt,
  type Crossing,
  type Stone,
} from '../../domain/world/crossings';
import type { Point } from '../../domain/world/graph';
import type { Polarity } from '../../domain/combat/polarity';
import type { World } from '../worldRuntime';
import type { Field } from './field';
import { Flight } from '../flight';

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
    this.sections = planCrossings(layout.graph, terrain, layout.crossingSeed);
    const arenas = layout.graph.main.filter((s) => s.kind === 'arena');
    this.terraces = [arenas[1]!, arenas.at(-1)!].map((site) => {
      const archer = field.enemies.find((e) => e.spawn.site === site && e.spawn.role === 'gunner')!;
      const { x, z } = archer.spawn;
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
    for (const e of this.field.enemies) e.ground = Math.max(e.ground, this.terraceHeight(e));
  }
  echoHeight(p: Point) {
    const c = this.section(p);
    const fixed = c?.stones.find(
      (s) => s.kind === 'fixed' && Math.hypot(s.x - p.x, s.z - p.z) < 0.1,
    );
    return (
      fixed?.y ?? Math.max(this.field.terrain.getTerrainHeight(p.x, p.z), this.terraceHeight(p))
    );
  }

  restoreEcho(world: World) {
    const echo = world.campaign?.data.echo;
    if (!echo) return;
    const c = this.section(echo);
    if (
      !c ||
      c.stones.some((s) => s.kind === 'fixed' && Math.hypot(s.x - echo.x, s.z - echo.z) < 0.1)
    )
      return;
    const entry = c.stones[0]!;
    world.campaign?.update({ echo: { x: entry.x, z: entry.z, amount: echo.amount } });
  }

  wind(p: Point) {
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
  section(p: Point) {
    for (const c of this.sections) {
      if (Math.abs(p.x - c.x) > 16 || Math.abs(p.z - c.z) > 16) continue;
      const { along, side } = coordinates(c, p);
      if (Math.abs(side) < 8 && Math.abs(along) <= c.extent + 1.45) return c;
    }
    return null;
  }
  gap(p: Point) {
    const c = this.section(p);
    return !!c && Math.abs(coordinates(c, p).along) < c.extent - 0.38;
  }
  age(s: Stone, tick: number) {
    return tick - (this.broken.get(s) ?? Infinity);
  }
  carry(world: World) {
    if (!this.standing) return;
    const { section: c, stone: s } = this.standing;
    if (!supports(s, world.fighter.polarity, this.age(s, world.tick))) return;
    const a = stoneAt(c, s, world.tick - 1),
      b = stoneAt(c, s, world.tick);
    world.x += b.x - a.x;
    world.z += b.z - a.z;
    world.ground += b.y - a.y;
  }
  private probe(world: World, c: Crossing): Support | null {
    for (const s of c.stones) {
      if (!supports(s, world.fighter.polarity, this.age(s, world.tick))) continue;
      const center = stoneAt(c, s, world.tick);
      const dx = world.x - center.x,
        dz = world.z - center.z;
      const a = dx * c.ux + dz * c.uz,
        b = dz * c.ux - dx * c.uz;
      const da = Math.sign(a) * Math.max(0, Math.abs(a) - s.half);
      const db = Math.sign(b) * Math.max(0, Math.abs(b) - s.width);
      if (Math.hypot(da, db) > (world.fighter.airborne && !world.flight.rising ? 0.15 : 0))
        continue;
      if ((da || db) && world.ground >= center.y && world.ground - center.y < 0.16) {
        world.x -= da * c.ux - db * c.uz;
        world.z -= da * c.uz + db * c.ux;
      }
      return { section: c, stone: s };
    }
    return null;
  }
  private touch(world: World, hit: Support) {
    const { section, stone } = hit;
    const index = section.stones.indexOf(stone);
    if (stone.kind === 'fragile' && (!this.broken.has(stone) || this.age(stone, world.tick) >= 245))
      this.broken.set(stone, world.tick);
    if (stone.kind === 'fixed') this.safe = { x: stone.x, z: stone.z, y: stone.y };
    if (section.name !== '공명 회랑') return;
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
  private retry(world: World, c: Crossing) {
    const f = world.fighter;
    const damage = c.optional ? 0 : Math.max(0, Math.min(f.hp - 1, f.stats.maxHp * 0.15));
    f.hp -= damage;
    world.x = this.safe.x;
    world.z = this.safe.z;
    world.ground = this.safe.y;
    world.flight = new Flight();
    world.flight.floor = world.ground;
    f.land();
    this.lost = null;
    this.sequence = 0;
    for (const s of c.stones) this.broken.delete(s);
    world.emit({ type: 'RETRY', tick: world.tick, optional: c.optional, damage });
  }
  advance(world: World) {
    const terrain = this.field.terrain;
    const c = this.section(world);
    const hit = c ? this.probe(world, c) : null;
    const overVoid = !terrain.walkable(world.x, world.z) || this.gap(world);
    const base = overVoid ? -Infinity : terrain.getTerrainHeight(world.x, world.z);
    const upper = this.terraceHeight(world);
    const floor = hit
      ? stoneAt(hit.section, hit.stone, world.tick).y
      : Math.max(base, upper <= world.ground + 0.25 ? upper : -Infinity);
    if (c && this.active !== c) {
      const edge = coordinates(c, world).along > 0 ? c.stones.at(-1)! : c.stones[0]!;
      this.safe = { x: edge.x, z: edge.z, y: edge.y };
      this.sequence = 0;
    }
    if (!world.fighter.airborne || c) this.lost = c ?? this.active;
    this.active = c;
    world.flight.advance(world, floor);
    if (world.fighter.airborne) {
      this.standing = null;
      if (world.ground < this.safe.y - 4.5) {
        if (this.lost) this.retry(world, this.lost);
        else world.fighter.hp = 0;
      }
      return;
    }
    this.lost = null;
    if (hit && this.standing?.stone !== hit.stone) this.touch(world, hit);
    this.standing = hit;
    if (!c && terrain.edgeDistance(world.x, world.z) < 0.45)
      this.safe = { x: world.x, z: world.z, y: world.ground };
  }
}
