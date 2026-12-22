import { hazards } from '../../domain/combat/constants';
import { leashMargin, type Spawn } from '../../domain/world/placement';
import type { Beam } from '../beamRegistry';
import { segmentHitsSphere } from '../collisionSweep';
import { Enemy } from '../enemyRuntime';
import { FIXED_DT, HZ } from '../fixedLoop';
import type { World } from '../worldRuntime';
import type { Field } from './field';
import type { AttackOrder } from './attackOrder';

type Mode = 'idle' | 'pursue' | 'warning' | 'rush' | 'beam' | 'return';
const tuning = {
  gunner: { hp: 40, reward: 100, speed: 3.4, range: 7.5, cooldown: 200 },
  ram: { hp: 40, reward: 100, speed: 4.1, range: 4, cooldown: 230 },
  sentry: { hp: 60, reward: 120, speed: 3.8, range: 5, cooldown: 178 },
  elite: { hp: 140, reward: 240, speed: 3.6, range: 7, cooldown: 250 },
} as const;

export class FieldEnemy extends Enemy {
  mode: Mode = 'idle';
  angle = 0;
  warningAt = 0;
  private due = 0;
  private volleys = 0;
  private beam: Beam | null = null;
  readonly profile: (typeof tuning)[keyof typeof tuning];

  constructor(
    readonly spawn: Spawn,
    private readonly order?: AttackOrder,
  ) {
    const { id, x, z, polarity, role, site } = spawn;
    const stats = tuning[role];
    super(id, x, z, polarity, stats.hp, stats.reward);
    this.profile = stats;
    this.ground = site.elevation;
  }

  reset() {
    this.stopBeam();
    this.mode = 'idle';
    this.x = this.spawn.x;
    this.z = this.spawn.z;
    this.ground = this.spawn.site.elevation;
    this.hp = this.maxHp;
    this.poise = 100;
    this.groggyUntil = 0;
    this.volleys = 0;
    this.lastHit = -Infinity;
  }

  private stopBeam() {
    if (this.beam) this.beam.active = false;
    this.beam = null;
  }

  private moveTo(field: Field, x: number, z: number, returning = false) {
    if (!returning && !field.canStand(x, z, 0.46)) return false;
    this.x = x;
    this.z = z;
    this.ground = field.terrain.getTerrainHeight(x, z);
    return true;
  }

  private returnHome(world: World, field: Field) {
    if (this.mode !== 'return') {
      this.stopBeam();
      this.mode = 'return';
      world.emit({ tick: world.tick, type: 'LEASH', target: this.id });
    }
    const dx = this.spawn.x - this.x,
      dz = this.spawn.z - this.z;
    const d = Math.hypot(dx, dz),
      step = 6 * FIXED_DT;
    if (d <= step) {
      this.reset();
      world.emit({ tick: world.tick, type: 'HOME', target: this.id });
      return;
    }
    this.moveTo(field, this.x + (dx * step) / d, this.z + (dz * step) / d, true);
  }

  private pursue(world: World, field: Field, dx: number, dz: number, distance: number) {
    const { range, speed } = this.profile;
    const advance = distance > range ? speed : 0;
    const strafe = this.spawn.role === 'sentry' ? (this.id % 2 === 0 ? 1.7 : -1.7) : 0;
    let vx = (dx * advance - dz * strafe) / distance;
    let vz = (dz * advance + dx * strafe) / distance;
    for (const other of field.enemies) {
      if (other === this || other.hp <= 0 || other.spawn.site !== this.spawn.site) continue;
      const a = this.x - other.x,
        b = this.z - other.z;
      const gap = a * a + b * b;
      if (gap < 4.84 && gap > 0) {
        const push = (2.2 - Math.sqrt(gap)) * 4;
        vx += a * push;
        vz += b * push;
      }
    }
    const x = this.x + vx * FIXED_DT,
      z = this.z + vz * FIXED_DT;
    if (Math.hypot(world.x - x, world.z - z) >= 1.45) this.moveTo(field, x, z);
  }

  private charge(world: World, field: Field) {
    const { tick } = world;
    if (this.mode === 'warning') {
      if (tick < this.due) return;
      this.mode = 'rush';
      this.due = tick + 48;
      world.emit({ tick, type: 'CHARGE_START' });
    }
    const step = 18 * FIXED_DT;
    const x = this.x + Math.sin(this.angle) * step,
      z = this.z - Math.cos(this.angle) * step;
    const hit = segmentHitsSphere(
      this.x - world.x,
      0,
      this.z - world.z,
      x - world.x,
      0,
      z - world.z,
      hazards.chargeRadius + hazards.playerRadius,
    );
    if (hit) {
      const result = world.fighter.defend(
        { kind: 'charge', enemyId: this.id, damage: 18 },
        world.inFront(this.x - world.x, this.z - world.z),
      );
      if (result.type === 'ENEMY_PARRIED') this.groggyUntil = tick + Math.round(result.groggy * HZ);
    }
    const site = this.spawn.site;
    const inside = Math.hypot(x - site.x, z - site.z) <= site.flatRadius + leashMargin;
    if (!hit && tick < this.due && inside && this.moveTo(field, x, z)) return;
    this.mode = 'pursue';
    this.due = tick + this.profile.cooldown;
  }

  attack(world: World, aim: number) {
    const { tick, barrage } = world;
    const role = this.spawn.role;
    this.due = tick + this.profile.cooldown;
    this.volleys++;
    if (role === 'ram' || (role === 'elite' && this.volleys % 2 === 0)) {
      this.mode = 'warning';
      this.angle = aim;
      this.warningAt = tick;
      this.due = tick + 36;
      world.emit({ type: 'CHARGE_WARNING', x: this.x, z: this.z, tick });
      return;
    }
    if (role === 'elite') {
      const beam = barrage.beams.find((b) => !b.active);
      if (beam) {
        this.beam = beam;
        beam.aim(world, this.x, this.z, aim, this.polarity, 72);
        this.mode = 'beam';
        return;
      }
    }
    const fan = role === 'gunner' ? 0 : 1;
    for (let i = -fan; i <= fan; i++) {
      const angle = aim + i * 0.27;
      barrage.shots.spawn(
        this.polarity,
        this.x,
        this.ground + hazards.playerHeight,
        this.z,
        Math.sin(angle) * 11,
        0,
        -Math.cos(angle) * 11,
        12,
        0.34,
        145,
      );
    }
    world.emit({ type: 'VOLLEY', x: this.x, z: this.z, tick, polarity: this.polarity });
  }

  think(world: World, field: Field) {
    if (this.hp <= 0) {
      this.stopBeam();
      return;
    }
    const { tick } = world;
    const { site } = this.spawn;
    const range = Math.hypot(world.x - site.x, world.z - site.z);
    if (this.mode === 'return' || range > site.flatRadius + leashMargin) {
      if (this.mode !== 'idle' || this.hp < this.maxHp) this.returnHome(world, field);
      return;
    }
    const dx = world.x - this.x,
      dz = world.z - this.z;
    const distance = Math.max(0.01, Math.hypot(dx, dz));
    if (this.mode === 'idle') {
      if (this.hp === this.maxHp && (range > site.flatRadius + 3 || distance > 26)) return;
      this.mode = 'pursue';
      this.due = tick + 55 + (this.id % 5) * 17;
      world.emit({ tick, type: 'AGGRO', target: this.id });
    }
    if (tick < this.groggyUntil) {
      this.stopBeam();
      this.mode = 'pursue';
      this.due = Math.max(this.due, this.groggyUntil + 36);
      return;
    }
    if (this.mode === 'beam') {
      if (this.beam?.active) return;
      this.beam = null;
      this.mode = 'pursue';
    }
    if (this.mode === 'rush' || this.mode === 'warning') return this.charge(world, field);
    if (tick >= this.due && distance < (this.spawn.role === 'ram' ? 10 : 16)) {
      const aim = Math.atan2(dx, -dz);
      if (!this.order) {
        this.attack(world, aim);
        return;
      }
      if (this.order.reserve(tick, this, this.due, aim)) return;
    }
    this.pursue(world, field, dx, dz, distance);
  }
}
