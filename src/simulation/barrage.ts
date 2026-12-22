import { hazards } from '../domain/combat/constants';
import { opposite, type Polarity } from '../domain/combat/polarity';
import { Beam } from './beamRegistry';
import { ProjectilePool } from './projectilePool';
import type { World } from './worldRuntime';

export class Barrage {
  readonly shots = new ProjectilePool();
  readonly beams: Beam[];
  absorbing = false;
  absorbedAt = -Infinity;
  pressure = 0;
  constructor(capacity = 2) {
    this.beams = Array.from({ length: capacity }, () => new Beam());
  }

  volley(world: World, x: number, z: number, angle: number, color: Polarity, fan = 2) {
    for (let i = -fan; i <= fan; i++) {
      const direction = angle + i * 0.32;
      const tint = i % 2 === 0 ? color : opposite(color);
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
    this.pressure = 0;
    this.shots.count = 0;
    for (const beam of this.beams) beam.active = beam.blocked = false;
  }

  update(world: World, prevX: number, prevZ: number, prevGround = world.ground) {
    const { shots } = this;
    for (let i = 0; i < shots.count && world.fighter.hp > 0;) {
      if (shots.steering[i]) shots.steer(i, world.x, world.z);
      shots.move(i);
      if (
        world.field &&
        shots.y[i]! <= world.field.terrain.getTerrainHeight(shots.x[i]!, shots.z[i]!)
      ) {
        shots.remove(i);
      } else if (shots.hits(i, prevX, prevZ, world.x, world.z, prevGround, world.ground)) {
        // 가드 방향은 관통 뒤 위치가 아닌 입사 방향으로 정한다.
        world.defend(
          {
            kind: 'projectile',
            polarity: shots.black[i] ? 'black' : 'white',
            damage: shots.damage[i]!,
          },
          -shots.vx[i]!,
          -shots.vz[i]!,
        );
        shots.remove(i);
      } else if (!shots.life[i]) shots.remove(i);
      else i++;
    }
    for (const beam of this.beams) {
      if (world.fighter.hp > 0 && beam.active) beam.advance(world);
    }
    // 십자 빔에서 뒤에 처리한 광선이 가드를 깨면 먼저 막았던 접점도 그 틱에 지운다.
    let blocked = false;
    for (const beam of this.beams) {
      if (!beam.active || world.fighter.action.kind !== 'GUARD') beam.blocked = false;
      blocked ||= beam.blocked;
    }
    if (blocked && !this.absorbing) this.absorbedAt = world.tick;
    this.absorbing = blocked;
    this.pressure = blocked ? 1 : Math.max(0, this.pressure - 1 / 10);
  }
}
