import { hazards } from '../domain/combat/constants';
import type { Polarity } from '../domain/combat/polarity';
import { seconds } from '../domain/shared/units';
import { segmentHitsSphere } from './collisionSweep';
import { FIXED_DT, HZ } from './fixedLoop';
import type { World } from './worldRuntime';

export class Beam {
  active = false;
  color: Polarity = 'white';
  x = 0;
  z = 0;
  ground = 0;
  endGround = 0;
  endX = 0;
  endZ = 0;
  firesAt = 0;
  stopsAt = 0;
  contact: 'ABSORB_BEAM' | 'PERFECT_BEAM' | 'HIT' | 'PIERCE' | 'GUARD_BREAK' | null = null;
  readonly entryNormal = { x: 0, y: 0, z: 0 };

  get blocked() {
    return this.contact === 'ABSORB_BEAM' || this.contact === 'PERFECT_BEAM';
  }

  private entered = false;
  private perfectAt: number | null = null;

  aim(
    world: World,
    x: number,
    z: number,
    angle: number,
    color: Polarity,
    duration: number,
    sourceGround?: number,
  ) {
    this.active = true;
    this.color = color;
    this.x = x;
    this.z = z;
    this.ground = sourceGround ?? world.field?.terrain.getTerrainHeight(x, z) ?? 0;
    this.endGround = this.ground;
    if (sourceGround !== undefined)
      this.endGround +=
        (30 * (world.ground - this.ground)) / Math.max(1, Math.hypot(x - world.x, z - world.z));
    this.endX = x + Math.sin(angle) * 30;
    this.endZ = z - Math.cos(angle) * 30;
    if (world.field) {
      const y = this.ground + hazards.playerHeight;
      let fraction = world.field.traversal.trace(
        x,
        y,
        z,
        this.endX,
        this.endGround + hazards.playerHeight,
        this.endZ,
      );
      // 상판 너머의 비탈에도 빔을 이어 그리지 않는다.
      for (let i = 1; i < 120 * fraction; i++) {
        const u = i / 120;
        if (
          world.field.terrain.getTerrainHeight(x + (this.endX - x) * u, z + (this.endZ - z) * u) >=
          y + u * (this.endGround - this.ground)
        ) {
          fraction = u;
          break;
        }
      }
      this.endGround = this.ground + (this.endGround - this.ground) * fraction;
      this.endX = x + (this.endX - x) * fraction;
      this.endZ = z + (this.endZ - z) * fraction;
    }
    this.firesAt = world.tick + Math.round(hazards.beamWarning * HZ);
    this.stopsAt = this.firesAt + duration;
    this.contact = null;
    this.entered = false;
    this.perfectAt = null;
    world.emit({ type: 'BEAM_WARNING', x: this.x, z: this.z, polarity: color, tick: world.tick });
  }

  advance(world: World) {
    const { tick } = world;
    this.contact = null;
    if (!this.active || tick < this.firesAt) return;
    if (tick >= this.stopsAt) {
      this.active = false;
      return;
    }
    if (tick === this.firesAt)
      world.emit({ type: 'BEAM_START', x: this.x, z: this.z, polarity: this.color, tick });
    const dx = this.x - world.x,
      dz = this.z - world.z;
    if (
      !segmentHitsSphere(
        dx,
        this.ground - world.ground,
        dz,
        this.endX - world.x,
        this.endGround - world.ground,
        this.endZ - world.z,
        hazards.playerRadius + hazards.beamRadius,
        this.entryNormal,
      )
    )
      return;
    if (world.field && !world.field.traversal.clear(this, world)) return;
    // 같은 빔에 재진입해도 첫 접촉의 저스트 보너스를 반복 지급하지 않는다.
    const sincePerfect = this.perfectAt === null ? null : seconds((tick - this.perfectAt) / HZ);
    const impact = world.defend(
      {
        kind: 'beam',
        polarity: this.color,
        dt: FIXED_DT,
        damagePerSecond: hazards.beamDamagePerSecond,
        contact: this.entered ? { kind: 'sustain', sincePerfect } : { kind: 'entry' },
      },
      dx,
      dz,
    );
    this.entered = true;
    // 지속 피해 틱에는 이벤트가 생략돼도 이 광선의 접촉은 남는다.
    if (
      impact.type === 'HIT' ||
      impact.type === 'PIERCE' ||
      impact.type === 'ABSORB_BEAM' ||
      impact.type === 'PERFECT_BEAM'
    )
      this.contact = impact.type;
    if (impact.type === 'PERFECT_BEAM') this.perfectAt = tick;
  }
}
