import { payout } from '../../domain/progression/economy';
import { patrolPlan, patrolPose } from '../../domain/world/patrol';
import { offset, coordinates } from '../../domain/world/crossings';
import { hazards } from '../../domain/combat/constants';
import { leashMargin, type Spawn } from '../../domain/world/placement';
import type { Beam } from '../beamRegistry';
import { segmentHitsSphere } from '../collisionSweep';
import { Enemy } from '../enemyRuntime';
import { FIXED_DT, HZ } from '../fixedLoop';
import type { World } from '../worldRuntime';
import type { Field } from './field';
import type { AttackOrder } from './attackOrder';

type Mode = 'idle' | 'pursue' | 'warning' | 'rush' | 'beam' | 'return' | 'windup';
const tuning = {
  blade: { hp: 56, reward: 110, speed: 4.2, range: 1.9, cooldown: 136 },
  beast: { hp: 76, reward: 140, speed: 4.8, range: 2.5, cooldown: 174 },
  gunner: { hp: 40, reward: 100, speed: 3.4, range: 7.5, cooldown: 200 },
  ram: { hp: 40, reward: 100, speed: 4.1, range: 4, cooldown: 230 },
  sentry: { hp: 60, reward: 120, speed: 3.8, range: 5, cooldown: 178 },
  elite: { hp: 140, reward: 240, speed: 3.6, range: 7, cooldown: 250 },
} as const;

const impulse = {
  light: { swing: 0.3, jump: 0.8, dash: 1.5 },
  medium: { swing: 0.15, jump: 0.5, dash: 0.7 },
  heavy: { swing: 0, jump: 0.12, dash: 0 },
} as const;
export class FieldEnemy extends Enemy {
  private seenTicks = 0;
  private pushedAt = -Infinity;
  private dashId = -Infinity;
  get walking() {
    return this.spawn.role === 'blade' || this.spawn.role === 'beast';
  }
  // 사격할 수 있는 첫 틱이다. 거리나 공격 순서에 따라 실제 일제 사격은 늦어질 수 있다.
  get volleyReadyAt() {
    const { role } = this.spawn;
    return this.mode === 'pursue' && (role === 'gunner' || role === 'sentry') ? this.due : Infinity;
  }
  get weight() {
    return this.spawn.role === 'elite'
      ? 'heavy'
      : this.spawn.role === 'beast' || this.spawn.role === 'ram'
        ? 'medium'
        : 'light';
  }

  push(world: World, kind: 'swing' | 'jump' | 'dash', angle: number) {
    if (!world.field || this.hp <= 0) return;
    if (kind === 'dash') {
      if (this.dashId === world.fighter.started) return;
      this.dashId = world.fighter.started;
    }
    const distance = impulse[this.weight][kind];
    if (!distance) return;
    const x = this.x + Math.sin(angle) * distance,
      z = this.z - Math.cos(angle) * distance;
    const field = world.field;
    if (this.walking && (!field.terrain.walkable(x, z) || field.traversal.gap({ x, z }))) {
      this.x = x;
      this.z = z;
      this.hurt(this.hp, world.tick);
      return;
    }
    if (this.moveTo(field, x, z)) {
      this.pushedAt = world.tick;
      if (this.mode === 'rush') {
        this.mode = 'pursue';
        this.due = world.tick + this.profile.cooldown;
      }
    }
  }
  mode: Mode = 'idle';
  angle = 0;
  warningAt = -Infinity;
  private due = 0;
  private volleys = 0;
  private beam: Beam | null = null;
  readonly profile: (typeof tuning)[keyof typeof tuning];

  private readonly patrol;
  look = 0;
  pulse = 0;
  striding = false;
  private patrolStart = 0;

  private watch(field: Field, tick: number) {
    const plan = this.patrol;
    const age = tick - this.patrolStart;
    const pose = patrolPose(plan, age);
    const { role, x, z } = this.spawn;
    this.look =
      plan.heading +
      pose.scan *
        (this.walking ? Math.PI / 2 : role === 'ram' ? 1.25 : role === 'sentry' ? 1 : 0.45);
    this.pulse = pose.pulse;
    if (!plan.radius || field.layout.terraces.some((s) => s === this.spawn)) return;
    const blend = Math.min(1, age / 80);
    const dx = x + pose.dx * blend - this.x,
      dz = z + pose.dz * blend - this.z;
    const d = Math.hypot(dx, dz);
    const step = Math.min(1, 0.045 / Math.max(0.001, d));
    this.striding = false;
    if (d <= 0.001) return;
    const px = this.x + dx * step,
      pz = this.z + dz * step;
    // 같은 줄에서 반대 방향으로 순찰할 때는 상대가 먼저 지나갈 때까지 멈춘다.
    if (this.spawn.site.kind !== 'passage') {
      for (const other of field.enemies) {
        if (
          other === this ||
          other.hp <= 0 ||
          other.spawn.site !== this.spawn.site ||
          other.mode !== 'idle'
        )
          continue;
        const next = (other.x - px) ** 2 + (other.z - pz) ** 2;
        if (next < 1.45 ** 2 && next < (other.x - this.x) ** 2 + (other.z - this.z) ** 2) return;
      }
    }
    this.striding = this.moveTo(field, px, pz);
  }

  constructor(
    readonly spawn: Spawn,
    private readonly order?: AttackOrder,
    seed = 0,
    stage = 1,
  ) {
    const { id, x, z, polarity, role, site } = spawn;
    const stats = tuning[role];
    super(
      id,
      x,
      z,
      polarity,
      Math.round(stats.hp * (1 + 0.14 * (stage - 1))),
      Math.round((stats.reward * payout(stage).field) / (site.kind === 'passage' ? 2 : 1)),
    );
    this.patrol = patrolPlan(seed, spawn);
    this.profile = stats;
    this.ground = site.elevation;
  }

  reset(tick = 0) {
    this.patrolStart = tick;
    this.striding = false;
    this.pulse = 0;
    this.look = this.patrol.heading;
    this.warningAt = -Infinity;
    this.stopBeam();
    this.mode = 'idle';
    this.x = this.spawn.x;
    this.z = this.spawn.z;
    this.ground = this.spawn.site.elevation;
    this.hp = this.maxHp;
    this.poise = 100;
    this.groggyUntil = 0;
    this.volleys = 0;
    this.dashId = this.pushedAt = -Infinity;
    this.lastHit = -Infinity;
  }

  private stopBeam() {
    if (this.beam) this.beam.active = false;
    this.beam = null;
  }

  private moveTo(field: Field, x: number, z: number, returning = false) {
    const { site } = this.spawn;
    if (site.kind === 'passage' && Math.hypot(x - site.x, z - site.z) > site.flatRadius)
      return false;
    if ((!returning || this.walking) && !field.canStand(x, z, 0.46)) return false;
    const path = field.traversal;
    const top = path.terraceHeight({ x, z });
    const base = field.terrain.getTerrainHeight(x, z);
    const under = path.deck({ x, z }) > this.ground + 2;
    const ground = under ? base : Math.max(base, top);
    if (this.walking && Math.abs(ground - this.ground) > 0.26) return false;
    this.x = x;
    this.z = z;
    this.ground = ground;
    return true;
  }

  // 사수 다리는 외측 경사로 하나로만 지상 보행과 이어진다.
  private waypoint(field: Field, target: { x: number; z: number; ground: number }) {
    if (!this.walking) return null;
    for (const t of field.traversal.terraces) {
      if (t.archer.spawn.site !== this.spawn.site) continue;
      const p = coordinates(t, this),
        goal = coordinates(t, target);
      const above = this.ground > t.y - 3;
      const up =
        target.ground > t.y - 2.9 &&
        Math.abs(goal.side) < 1.76 &&
        goal.along >= -1.8 &&
        goal.along <= 6.8;
      if (up && (!above || p.along > 1.8)) {
        if (!above && p.side > 1.46 && p.along < 1.4)
          return offset(t, Math.min(-1.6, p.along), 0.4);
        if (!above && Math.abs(p.side) > 1.47) {
          if (p.along < 6.52) return offset(t, 6.68, p.side > 0 ? 1.86 : -1.86);
          return offset(t, 6.65, 0);
        }
        if (!above && p.along < 1.82) return offset(t, 1.6, -2.2);
        return offset(t, 0, 0);
      }
      if (!up && above) return offset(t, 6.78, 0);
      if (!up && !above && p.along > 1.8 && goal.along < 1.8 && Math.abs(p.side) < 1.65)
        return offset(t, 6.7, -2);
    }
    return null;
  }

  private follow(field: Field, point: { x: number; z: number }, speed: number) {
    const dx = point.x - this.x,
      dz = point.z - this.z;
    const scale = Math.min(1, (speed * FIXED_DT) / Math.max(0.01, Math.hypot(dx, dz)));
    const x = this.x + dx * scale,
      z = this.z + dz * scale;
    if (!this.moveTo(field, x, z) && !this.moveTo(field, this.x, z)) this.moveTo(field, x, this.z);
  }

  private returnHome(world: World, field: Field) {
    if (this.mode !== 'return') {
      this.stopBeam();
      this.mode = 'return';
      world.emit({ tick: world.tick, type: 'LEASH', target: this.id });
    }
    const next = this.waypoint(field, { ...this.spawn, ground: this.spawn.site.elevation });
    if (next) {
      this.follow(field, next, 6);
      return;
    }
    const dx = this.spawn.x - this.x,
      dz = this.spawn.z - this.z;
    const d = Math.hypot(dx, dz),
      step = 6 * FIXED_DT;
    if (d <= step) {
      this.reset(world.tick);
      this.ground = Math.max(this.ground, field.traversal.terraceHeight(this));
      world.emit({ tick: world.tick, type: 'HOME', target: this.id });
      return;
    }
    if (!this.moveTo(field, this.x + (dx * step) / d, this.z + (dz * step) / d, true))
      this.follow(field, this.spawn, 6);
  }

  private pursue(world: World, field: Field, dx: number, dz: number, distance: number) {
    const { range, speed } = this.profile;
    const advance = distance > range ? speed : 0;
    const strafe =
      this.spawn.role === 'beast' && distance > 3
        ? this.id % 2
          ? 2.2
          : -2.2
        : this.spawn.role === 'sentry'
          ? this.id % 2 === 0
            ? 1.7
            : -1.7
          : 0;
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
    if (Math.hypot(world.x - x, world.z - z) < 1.45 || this.moveTo(field, x, z)) return;
    // 석단의 모서리에서는 진행 성분 중 막히지 않은 축으로 미끄러진다.
    if (!this.moveTo(field, x, this.z)) this.moveTo(field, this.x, z);
  }

  private charge(world: World, field: Field) {
    const { tick } = world;
    if (this.mode === 'warning') {
      if (
        field.traversal.clear(this, world) &&
        world.view.contains(this.x, this.heightAt(tick), this.z)
      )
        this.seenTicks++;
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
    if (hit && Math.abs(this.ground - world.ground) <= 1.8 && field.traversal.clear(this, world)) {
      const canRespond = world.fighter.action.kind !== 'GUARD_BREAK';
      const result = world.defend(
        { kind: 'charge', enemyId: this.id, damage: 18 },
        this.x - world.x,
        this.z - world.z,
      );
      if (canRespond && this.seenTicks >= 12 && (result.type === 'HIT' || result.type === 'BLOCK'))
        field.knockback(world, this.angle, result.type === 'HIT' ? 2.5 : 0.7);
      if (result.type === 'ENEMY_PARRIED') this.groggyUntil = tick + Math.round(result.groggy * HZ);
    }
    const site = this.spawn.site;
    const inside =
      Math.hypot(x - site.x, z - site.z) <=
      site.flatRadius + (site.kind === 'passage' ? 0 : leashMargin);
    if (!hit && tick < this.due && inside) {
      if (this.walking && (!field.terrain.walkable(x, z) || field.traversal.gap({ x, z }))) {
        this.x = x;
        this.z = z;
        this.hurt(this.hp, tick);
        return;
      }
      if (this.moveTo(field, x, z)) return;
    }
    this.mode = 'pursue';
    this.due = tick + this.profile.cooldown;
  }

  warnCharge(world: World, aim: number) {
    const { tick } = world;
    this.seenTicks = 0;
    this.mode = 'warning';
    this.angle = aim;
    this.warningAt = tick;
    this.due = tick + 36;
    world.emit({ type: 'CHARGE_WARNING', x: this.x, z: this.z, tick });
  }

  attack(world: World, aim: number) {
    const { tick, barrage } = world;
    const role = this.spawn.role;
    this.due = tick + this.profile.cooldown;
    this.volleys++;
    if (this.walking && this.volleys % 2 === 1) {
      this.mode = 'windup';
      world.emit({ type: 'WINDUP', tick, target: this.id });
      this.angle = aim;
      this.warningAt = tick;
      this.due = tick + 32;
      return;
    }
    if (this.walking || role === 'ram' || (role === 'elite' && this.volleys % 2 === 0)) {
      this.warnCharge(world, aim);
      return;
    }
    if (role === 'elite') {
      const beam = barrage.beams.find((b) => !b.active);
      if (beam) {
        this.beam = beam;
        beam.aim(world, this.x, this.z, aim, this.polarity, 72, this.ground);
        this.mode = 'beam';
        return;
      }
    }
    const { site } = this.spawn;
    const life =
      site.kind === 'passage'
        ? Math.max(
            1,
            Math.floor(
              ((site.flatRadius + 1 - Math.hypot(this.x - site.x, this.z - site.z)) * HZ) / 11,
            ),
          )
        : 145;
    const fan = role === 'gunner' ? 0 : 1;
    for (let i = -fan; i <= fan; i++) {
      const angle = aim + i * 0.27;
      barrage.shots.spawn(
        this.polarity,
        this.x,
        this.ground + hazards.playerHeight,
        this.z,
        Math.sin(angle) * 11,
        ((world.ground - this.ground) * 11) /
          Math.max(2, Math.hypot(world.x - this.x, world.z - this.z)),
        -Math.cos(angle) * 11,
        12,
        0.34,
        life,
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
    const homeDistance = Math.hypot(world.x - this.spawn.x, world.z - this.spawn.z);
    // 증원은 첫 줄과 동시에 접근하지 않는다. 먼저 다가가거나 공격하면 바로 대응한다.
    if (
      this.spawn.group >= 100 &&
      site.kind !== 'passage' &&
      this.mode === 'idle' &&
      this.hp === this.maxHp &&
      homeDistance > 8 &&
      field.enemies.some((e) => e.spawn.site === site && e.spawn.group < 100 && e.hp > 0)
    )
      return;
    const road = site.kind === 'passage';
    if (
      this.mode === 'idle' &&
      this.hp === this.maxHp &&
      (field.traversal.active ||
        (road
          ? range > site.flatRadius - 1 || world.fighter.airborne
          : range > site.flatRadius + 3 || homeDistance > 26))
    ) {
      if (range < 65) this.watch(field, tick);
      return;
    }
    // 전투장을 달려 나가도 다음 순찰 지점까지 양쪽 무리가 겹치지 않는다.
    const outside = road
      ? range > site.flatRadius + 0.5
      : range > site.flatRadius + leashMargin ||
        homeDistance > site.flatRadius * 1.6 + leashMargin ||
        (range > site.flatRadius + 3 && field.onApproach(world));
    if (field.traversal.active || this.mode === 'return' || outside) {
      if (this.mode !== 'idle' || this.hp < this.maxHp) this.returnHome(world, field);
      return;
    }
    const dx = world.x - this.x,
      dz = world.z - this.z;
    const distance = Math.max(0.01, Math.hypot(dx, dz));
    if (this.mode === 'idle') {
      this.mode = 'pursue';
      this.due = tick + (road ? 45 + (this.id % 3) * 9 : 55 + (this.id % 5) * 17);
      world.emit({ tick, type: 'AGGRO', target: this.id });
    }
    if (tick < this.groggyUntil) {
      this.stopBeam();
      this.mode = 'pursue';
      this.due = Math.max(this.due, this.groggyUntil + 36);
      return;
    }
    if (this.pushedAt === tick) return;
    if (this.mode === 'windup') {
      if (tick < this.due) return;
      if (this.spawn.role === 'beast')
        world.barrage.shock(
          world,
          this.x,
          this.z,
          this.polarity,
          this.ground,
          road ? site.flatRadius + 1 - Math.hypot(this.x - site.x, this.z - site.z) : 40,
        );
      else if (
        distance <= 3 &&
        Math.abs(this.ground - world.ground) < 1.8 &&
        field.traversal.clear(this, world) &&
        dx * Math.sin(this.angle) - dz * Math.cos(this.angle) > distance * 0.25
      )
        world.defend({ kind: 'slash', enemyId: this.id, damage: 16 }, -dx, -dz);
      this.mode = 'pursue';
      this.due = tick + this.profile.cooldown;
      return;
    }
    if (this.mode === 'beam') {
      if (this.beam?.active) return;
      this.beam = null;
      this.mode = 'pursue';
    }
    if (this.mode === 'rush' || this.mode === 'warning') return this.charge(world, field);
    const next = this.waypoint(field, world);
    if (next) {
      this.follow(field, next, this.profile.speed);
      return;
    }
    if (
      tick >= this.due &&
      (!this.walking ||
        (Math.abs(this.ground - world.ground) <= 1.8 && field.traversal.clear(this, world))) &&
      distance <
        (this.walking
          ? this.volleys % 2 === 0
            ? this.spawn.role === 'blade'
              ? 2.8
              : 5
            : 10
          : this.spawn.role === 'ram'
            ? 10
            : 16)
    ) {
      const aim = Math.atan2(dx, -dz);
      if (!this.order) {
        this.attack(world, aim);
        return;
      }
      if (this.order.reserve(tick, this, this.due, aim)) return;
    }
    if (!field.traversal.terraces.some((t) => t.archer === this))
      this.pursue(world, field, dx, dz, distance);
  }
}
