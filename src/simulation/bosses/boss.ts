import { hazards } from '../../domain/combat/constants';
import type { Polarity } from '../../domain/combat/polarity';
import type { Bosses } from '../../domain/progression/growth';
import type { EntityId } from '../../domain/shared/units';
import type { Site } from '../../domain/world/graph';
import { segmentHitsSphere } from '../collisionSweep';
import { Enemy } from '../enemyRuntime';
import { FIXED_DT, HZ } from '../fixedLoop';
import type { World } from '../worldRuntime';

export abstract class Boss extends Enemy {
  active = false;
  hard = false;
  extensionAt: number | null = null;
  cue = '';
  override get maxHp() {
    return this.hard ? Math.round(this.baseHp * 1.2) : this.baseHp;
  }
  protected chain(world: World, pattern: string) {
    world.emit({ type: 'BOSS_CHAIN', tick: world.tick, boss: this.kind, pattern });
  }
  phase: 1 | 2 = 1;
  charge: 'idle' | 'warning' | 'rush' = 'idle';
  angle = 0;
  warningAt = 0;
  warningLength = 30;
  private stopAt = 0;

  constructor(
    readonly kind: keyof Bosses,
    readonly name: string,
    readonly initialArena: Site,
    id: EntityId,
    hp: number,
    reward: number,
    readonly initial: Polarity,
  ) {
    super(id, initialArena.x, initialArena.z, initial, hp, reward, 250);
    this.ground = initialArena.elevation;
    // 문을 통과하기 전에는 록온과 유도탄의 대상에서 제외한다.
    this.hp = 0;
  }

  get arena() {
    return this.initialArena;
  }

  reset() {
    this.warningAt = 0;
    this.warningLength = 30;
    this.stopAt = 0;
    this.extensionAt = null;
    this.cue = '';
    this.hard = false;
    this.ground = this.arena.elevation;
    this.x = this.arena.x;
    this.z = this.arena.z;
    this.hp = 0;
    this.active = false;
    this.phase = 1;
    this.charge = 'idle';
    this.polarity = this.initial;
    this.angle = 0;
    this.lastHit = this.lastSwing = -Infinity;
    this.groggyUntil = 0;
    this.poise = this.maxPoise;
  }

  tryEnter(world: World) {
    const { arena, kind } = this;
    if (this.active || world.campaign!.data.bosses[kind]) return;
    if (Math.hypot(world.x - arena.x, world.z - arena.z) > arena.flatRadius - 0.65) return;
    this.reset();
    const { rating, stageId } = world.campaign!.data;
    this.hard =
      rating.difficulty === 'hard' && (stageId === 1 || (kind === 'monolith' && stageId <= 6));
    this.hp = this.maxHp;
    this.active = true;
    world.barrage.clear();
    world.emit({ type: 'BOSS_START', boss: kind, tick: world.tick });
    this.begin(world);
  }

  confine(world: World) {
    const { arena } = this;
    const dx = world.x - arena.x,
      dz = world.z - arena.z;
    const distance = Math.hypot(dx, dz);
    const edge = arena.flatRadius - 0.6;
    if (distance <= edge) return;
    world.x = arena.x + (dx * edge) / distance;
    world.z = arena.z + (dz * edge) / distance;
  }

  defeated(world: World) {
    if (!this.active) return;
    this.active = false;
    this.charge = 'idle';
    world.barrage.clear();
    const campaign = world.campaign!;
    const ending = this.kind === 'eclipse';
    campaign.update({
      bosses: { ...campaign.data.bosses, [this.kind]: true },
      ending,
      ...([2, 4].includes(campaign.data.stageId) && !ending
        ? {
            shortcutOpen: campaign.data.stageId === 2,
            activated: [...campaign.data.activated, 'midpoint' as const],
          }
        : {}),
      clears: campaign.data.clears + Number(ending && campaign.data.stageId === 1),
    });
    if (ending)
      world.emit({ type: 'HIGHLAND_CLEARED', tick: world.tick, clears: campaign.data.clears });
    campaign.victoryAt = world.tick;
    world.field!.cleared.add(this.arena.id);
    world.emit({ type: 'BOSS_DEFEATED', boss: this.kind, tick: world.tick });
  }

  protected abstract begin(world: World): void;
  abstract think(world: World): void;

  protected aim(world: World) {
    return Math.atan2(world.x - this.x, this.z - world.z);
  }

  protected warn(world: World, length = 30) {
    this.angle = this.aim(world);
    this.warningAt = world.tick;
    this.warningLength = length;
    this.charge = 'warning';
    world.emit({ tick: world.tick, type: 'CHARGE_WARNING', x: this.x, z: this.z });
  }

  protected dash(world: World) {
    if (this.charge !== 'warning') return;
    this.charge = 'rush';
    this.stopAt = world.tick + 105;
    world.emit({ tick: world.tick, type: 'CHARGE_START' });
  }

  protected advanceDash(world: World, damage: number) {
    const { tick } = world;
    const step = hazards.chargeSpeed * FIXED_DT;
    const x = this.x + Math.sin(this.angle) * step,
      z = this.z - Math.cos(this.angle) * step;
    const dx = this.x - world.x,
      dz = this.z - world.z;
    const hit = segmentHitsSphere(
      dx,
      0,
      dz,
      x - world.x,
      0,
      z - world.z,
      hazards.chargeRadius + hazards.playerRadius,
    );
    if (hit) {
      const impact = world.defend({ kind: 'charge', enemyId: this.id, damage }, dx, dz);
      if (impact.type === 'ENEMY_PARRIED') this.groggyUntil = tick + Math.round(impact.groggy * HZ);
    }
    if (
      !hit &&
      tick < this.stopAt &&
      Math.hypot(x - this.arena.x, z - this.arena.z) < this.arena.flatRadius - 0.3
    ) {
      this.x = x;
      this.z = z;
      return;
    }
    this.charge = 'idle';
  }

  protected approach(x: number, z: number, speed: number) {
    const dx = x - this.x,
      dz = z - this.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.01) return;
    const ratio = Math.min(1, (speed * FIXED_DT) / d);
    this.x += dx * ratio;
    this.z += dz * ratio;
  }

  protected shoot(
    world: World,
    x: number,
    z: number,
    angle: number,
    speed: number,
    damage: number,
    color: Polarity,
  ) {
    world.barrage.shots.spawn(
      color,
      x,
      this.ground + hazards.playerHeight,
      z,
      Math.sin(angle) * speed,
      0,
      -Math.cos(angle) * speed,
      damage,
      0.36,
      200,
    );
  }
}
