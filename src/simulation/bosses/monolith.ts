import {
  advanceMonolith,
  beamDuration,
  monolithAction,
  monolithColor,
  type MonolithClock,
} from '../../domain/bosses/monolith';
import { entityId } from '../../domain/shared/units';
import type { Site } from '../../domain/world/graph';
import type { World } from '../worldRuntime';
import { Boss } from './boss';

export class Monolith extends Boss {
  private clock: MonolithClock = { phase: 1, since: 0 };

  constructor(arena: Site) {
    super('monolith', '고원의 모노리스 파수꾼', arena, entityId(1000), 1800, 720, 'white');
  }

  override heightAt(tick: number) {
    return this.ground + (tick < this.groggyUntil ? 1.47 : 2.24);
  }

  protected begin(world: World) {
    this.clock = { phase: 1, since: world.tick };
  }

  private switchPhase(world: World) {
    const tick = world.tick;
    this.clock = advanceMonolith(this.clock, tick, this.hp, this.maxHp);
    const color = monolithColor(this.clock, tick);
    const phaseChanged = this.phase !== this.clock.phase;
    if (!phaseChanged && color === this.polarity) return;
    if (phaseChanged) {
      this.phase = this.clock.phase;
      this.charge = 'idle';
      world.barrage.clear();
    }
    this.polarity = color;
    world.emit({
      tick,
      type: phaseChanged ? 'BOSS_PHASE' : 'BOSS_SWITCH',
      boss: this.kind,
      phase: this.phase,
      polarity: color,
    });
  }

  private fan(world: World) {
    const angle = this.aim(world);
    for (let i = -5; i <= 5; i++)
      this.shoot(world, this.x, this.z, angle + i * 0.17, 13, 13, this.polarity);
    world.emit({ type: 'VOLLEY', x: this.x, z: this.z, tick: world.tick, polarity: this.polarity });
  }

  private shock(world: World) {
    const angle = this.aim(world);
    for (let i = 0; i < 32; i++)
      this.shoot(world, this.x, this.z, angle + (i * Math.PI) / 16, 14, 14, this.polarity);
    world.emit({ type: 'SHOCKWAVE', tick: world.tick, polarity: this.polarity });
  }

  private cross(world: World) {
    const angle = this.aim(world);
    // 좌우의 발사점에서 시작한 두 갈래가 예고한 위치에서 교차한다.
    for (let side = -1; side <= 1; side += 2) {
      const x = this.x + Math.cos(angle) * side * 3.2,
        z = this.z + Math.sin(angle) * side * 3.2;
      const aim = Math.atan2(world.x - x, z - world.z);
      for (let i = -2; i <= 2; i++) this.shoot(world, x, z, aim + i * 0.17, 19, 10, 'black');
    }
    world.emit({ type: 'CROSS_FIRE', tick: world.tick, polarity: 'black' });
  }

  think(world: World) {
    if (!this.active) return;
    const { tick, barrage } = world;
    this.switchPhase(world);
    if (tick < this.groggyUntil) {
      this.charge = 'idle';
      for (const beam of barrage.beams) beam.active = false;
      return;
    }
    switch (monolithAction(this.clock, tick)) {
      case 'fan':
        this.fan(world);
        break;
      case 'shock':
        this.shock(world);
        break;
      case 'cross':
        this.cross(world);
        break;
      case 'aim':
        barrage.beams[0]!.aim(
          world,
          this.x,
          this.z,
          this.aim(world),
          this.polarity,
          beamDuration(this.clock),
        );
        break;
      case 'warn':
        this.warn(world);
        break;
      case 'rush':
        this.dash(world);
        break;
    }
    if (this.charge === 'rush') this.advanceDash(world, 34);
    else if (this.charge === 'idle' && !barrage.beams[0]!.active)
      this.approach(this.arena.x, this.arena.z, 8);
  }
}
