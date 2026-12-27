import type { Refuge } from '../domain/bosses/keeper';
import { Counters } from './counters';
import { hazards } from '../domain/combat/constants';
import { opposite, type Polarity } from '../domain/combat/polarity';
import { HZ } from './fixedLoop';
import { Beam } from './beamRegistry';
import { ProjectilePool } from './projectilePool';
import type { World } from './worldRuntime';

// 중앙에서 몇 발 떨어졌는지로 발사와 장전 표시의 방향·색을 함께 정한다.
export const volleyStep = 0.32;
export const volleyPolarity = (center: Polarity, lane: number) =>
  lane % 2 === 0 ? center : opposite(center);

export interface Wave {
  x: number;
  z: number;
  start: number;
  radius: number;
  polarity: Polarity;
  limit: number;
  crossed: boolean;
  direction?: number;
  drySide?: Refuge;
  ground: number;
}
export const waveTop = 0.48;
export function waveFloor(wave: Wave, x: number, surface: number) {
  if (wave.direction === undefined || (wave.drySide && (x - wave.x) * wave.drySide < 0))
    return surface;
  return Math.min(surface, wave.ground);
}
export class Barrage {
  readonly waves: Wave[] = [];
  shock(world: World, x: number, z: number, polarity: Polarity, sourceGround?: number, limit = 40) {
    this.waves.push({
      x,
      z,
      ground: sourceGround ?? world.field?.traversal.surface(world, { x, z }) ?? 0,
      start: world.tick,
      radius: 0,
      polarity,
      limit,
      crossed: false,
    });
    world.emit({ type: 'SHOCKWAVE', tick: world.tick, polarity });
  }

  tide(
    world: World,
    x: number,
    z: number,
    polarity: Polarity,
    direction: number,
    drySide?: Refuge,
  ) {
    this.shock(world, x, z, polarity, world.field!.terrain.getTerrainHeight(x, z), 49);
    this.waves.at(-1)!.direction = direction;
    if (drySide) this.waves.at(-1)!.drySide = drySide;
  }

  private propagate(world: World, prevX: number, prevZ: number) {
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const wave = this.waves[i]!;
      const dx = wave.x - world.x,
        dz = wave.z - world.z;
      const a = wave.direction;
      const distance = (u: number, v: number) =>
        a === undefined ? Math.hypot(u, v) : -u * Math.sin(a) + v * Math.cos(a);
      const before = distance(wave.x - prevX, wave.z - prevZ) - wave.radius;
      wave.radius = ((world.tick - wave.start + 1) * 14) / HZ;
      if (wave.radius > wave.limit) {
        this.waves.splice(i, 1);
        continue;
      }
      if (
        wave.crossed ||
        before < -hazards.playerRadius ||
        distance(dx, dz) > wave.radius + hazards.playerRadius
      )
        continue;
      wave.crossed = true;
      if (
        world.field &&
        (!world.field.traversal.clear(wave, world) ||
          Math.abs(world.flight.floor - wave.ground) > 1.8)
      )
        continue;
      if (a !== undefined && world.ground > waveFloor(wave, world.x, world.flight.floor) + waveTop)
        continue;
      if (world.ground - world.flight.floor > waveTop || world.fighter.hp <= 0) continue;
      world.defend(
        { kind: 'projectile', wave: true, polarity: wave.polarity, damage: 14 },
        a === undefined ? dx : -Math.sin(a),
        a === undefined ? dz : Math.cos(a),
      );
    }
  }
  readonly counters = new Counters();
  readonly shots = new ProjectilePool();
  readonly beams: Beam[];
  absorbing = false;
  absorbedAt = -Infinity;
  pressingBeam: Beam | undefined;
  pressedAt = -Infinity;
  pressure = 0;
  constructor(capacity = 2) {
    this.beams = Array.from({ length: capacity }, () => new Beam());
  }

  volley(world: World, x: number, z: number, angle: number, color: Polarity, fan = 2) {
    for (let i = -fan; i <= fan; i++) {
      const direction = angle + i * volleyStep;
      const tint = volleyPolarity(color, i);
      this.shots.spawn(
        tint,
        x,
        hazards.playerHeight + (world.field?.terrain.getTerrainHeight(x, z) ?? 0),
        z,
        Math.sin(direction) * hazards.projectileSpeed,
        0,
        -Math.cos(direction) * hazards.projectileSpeed,
      );
    }
    world.emit({ type: 'VOLLEY', x, z, tick: world.tick, polarity: color });
  }

  clear() {
    this.absorbing = false;
    this.absorbedAt = -Infinity;
    this.pressingBeam = undefined;
    this.pressedAt = -Infinity;
    this.pressure = 0;
    this.counters.pending.length = 0;
    this.waves.length = 0;
    this.shots.count = 0;
    for (const beam of this.beams) {
      beam.active = false;
      beam.contact = null;
    }
  }

  update(world: World, prevX: number, prevZ: number, prevGround = world.ground) {
    this.propagate(world, prevX, prevZ);
    const { shots } = this;
    this.counters.update(world, shots);
    for (let i = 0; i < shots.count && world.fighter.hp > 0;) {
      if (shots.tide[i] && world.field) {
        const arena = world.field.eclipse.arena;
        if (shots.turnAtRim(i, arena.x, arena.z, arena.flatRadius - 1)) {
          i++;
          continue;
        }
      }
      if (shots.steering[i]) shots.steer(i, world.x, world.z);
      shots.move(i);
      if (
        world.field &&
        (shots.y[i]! - (shots.counter[i] ? shots.radius[i]! : 0) <=
          world.field.terrain.getTerrainHeight(shots.x[i]!, shots.z[i]!) ||
          world.field.traversal.trace(
            shots.prevX[i]!,
            shots.prevY[i]!,
            shots.prevZ[i]!,
            shots.x[i]!,
            shots.y[i]!,
            shots.z[i]!,
          ) < 1)
      ) {
        shots.remove(i);
      } else if (shots.hits(i, prevX, prevZ, world.x, world.z, prevGround, world.ground)) {
        // 가드 판정은 속도 방향을 쓰고, 탄을 제거하기 전에 접촉 법선을 따로 남긴다.
        const polarity = shots.black[i] ? 'black' : 'white';
        world.defend(
          {
            kind: 'projectile',
            polarity,
            damage: shots.damage[i]!,
            ...(shots.counter[i] ? { counterGauge: shots.counter[i]! } : {}),
          },
          -shots.vx[i]!,
          -shots.vz[i]!,
          { ...shots.entryNormal, polarity },
        );
        shots.remove(i);
      } else if (!shots.life[i]) shots.remove(i);
      else i++;
    }
    for (const beam of this.beams) {
      if (world.fighter.hp > 0 && beam.active) beam.advance(world);
    }
    // 십자 빔에서 뒤의 광선이 막기를 깨면 검의 접점도 그 틱에 체표로 옮긴다.
    let blocked = false;
    let pressing: Beam | undefined;
    for (const beam of this.beams) {
      if (!beam.active) beam.contact = null;
      else if (beam.blocked && world.fighter.action.kind !== 'GUARD') beam.contact = 'GUARD_BREAK';
      blocked ||= beam.blocked;
      if (beam.contact === 'HIT' || beam.contact === 'PIERCE') pressing ??= beam;
    }
    if (pressing && !this.pressingBeam) this.pressedAt = world.tick;
    this.pressingBeam = pressing;
    if (blocked && !this.absorbing) this.absorbedAt = world.tick;
    this.absorbing = blocked;
    this.pressure = blocked ? 1 : Math.max(0, this.pressure - 1 / 10);
  }
}
