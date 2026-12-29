import { practiceJourney, type Duel } from '../domain/progression/practice';
import { Practice } from './field/practice';
import type { IncomingAttack } from '../domain/combat/defense';
import { lightAttack, movement, plungePoise } from '../domain/combat/constants';
import { damageScale } from '../domain/combat/polarity';
import { emptyCombo } from '../domain/progression/combo';
import { entityId } from '../domain/shared/units';
import { withinSwing } from './collisionSweep';
import { Barrage } from './barrage';
import { CameraFrame, initialTilt } from './cameraFrame';
import { Rewards } from './rewards';
import { Releases } from './releaseRuntime';
import { TrainingPattern } from './trainingPattern';
import { type Controls, control } from './controls';
import { Enemy } from './enemyRuntime';
import { Boss } from './bosses/boss';
import type { Emit, ShotContact } from './events';
import { windBoost } from '../domain/world/crossings';
import { Flight } from './flight';
import { Footwork } from './footwork';
import { Fighter } from './fighter';
import { FIXED_DT } from './fixedLoop';
import { FieldEnemy } from './field/fieldEnemy';
import { Field } from './field/field';
import { Campaign } from './field/campaign';
import { highlandJourney, type Journey } from '../domain/progression/journey';

export type { GameEvent } from './events';
export const ROOM_RADIUS = 13;
export type GameMode = 'field' | 'training';

export class World {
  tick = 0;
  x = 0;
  z = 5;
  ground = 0;
  yaw = 0;
  pitch = 0.49;
  facing = 0;
  moving = false;
  stride = 0;
  flight = new Flight();
  gait = new Footwork();
  locked: Enemy | null = null;
  fighter: Fighter;
  readonly pattern = new TrainingPattern(new Enemy(entityId(1), 0, -2.5, 'black', 260));
  // 같은 틱의 처치 보상은 공격 방식이나 투사체 슬롯에 무관하게 ID 순으로 처리한다.
  readonly enemies: Enemy[];
  readonly field: Field | null;
  readonly practice: Practice | null;
  readonly campaign: Campaign | null;
  readonly view = new CameraFrame();
  readonly releases = new Releases();
  rewards = new Rewards();
  readonly barrage: Barrage;
  started = false;
  readonly tuning = {
    walkSpeed: Number(movement.walkSpeed),
    reach: Number(lightAttack.reach),
    sensitivity: 0.004,
  };

  constructor(
    readonly seed: number,
    readonly emit: Emit,
    readonly mode: GameMode = 'training',
    saved?: Journey,
    duel?: Duel,
  ) {
    this.practice =
      mode === 'field' && duel && saved?.completions ? new Practice(duel, saved.heals) : null;
    if (this.practice && saved) saved = practiceJourney(saved, this.practice.duel);
    this.field = mode === 'field' ? new Field(seed, saved?.generatorVersion, saved?.stageId) : null;
    this.barrage = new Barrage(this.field ? 4 : 2);
    this.campaign = this.field ? new Campaign(saved ?? highlandJourney(seed), this.rewards) : null;
    this.enemies = this.field
      ? [
          ...this.field.enemies,
          ...this.field.reserves,
          this.field.monolith,
          ...(this.field.twins ? [this.field.twins.partner] : []),
          ...this.field.eclipse.drones,
          this.field.eclipse,
          ...(this.field.night ? [this.field.night] : []),
        ]
      : [
          this.pattern.enemy,
          new Enemy(entityId(2), -3, -4, 'white', 40),
          new Enemy(entityId(3), -5.3, -1.8, 'white', 40),
          new Enemy(entityId(4), -6.25, 1.2, 'white', 40),
        ];
    this.field?.deploy(saved?.rating.difficulty === 'hard');
    if (this.field) this.pitch = initialTilt(this);
    this.fighter = new Fighter(emit, this.campaign?.data.build);
    this.campaign?.place(this);
    this.practice?.place(this);
    this.field?.traversal.reset(this);
    this.field?.traversal.restoreEcho(this);
    this.gait.advance(this, 0, 0);
    this.view.update(this, true);
  }

  canLock(enemy: Enemy) {
    return (
      enemy.hp > 0 &&
      (!this.field ||
        (Math.hypot(enemy.x - this.x, enemy.z - this.z) <= 28 &&
          this.field.traversal.clear(this, enemy)))
    );
  }

  private lock(enemy: Enemy | null) {
    this.locked = enemy;
    this.emit({ tick: this.tick, type: 'LOCK', target: enemy?.id ?? null });
  }

  defend(attack: IncomingAttack, dx: number, dz: number, shot?: ShotContact) {
    const front = dx * Math.sin(this.facing) - dz * Math.cos(this.facing) >= 0;
    return this.fighter.defend(attack, front, Math.atan2(dx, -dz), shot);
  }

  respawn() {
    this.x = this.facing = this.yaw = this.stride = 0;
    this.flight = new Flight();
    this.gait = new Footwork();
    this.z = 5;
    this.pitch = this.field ? initialTilt(this) : 0.49;
    this.ground = 0;
    this.started = this.moving = false;
    this.locked = null;
    this.fighter = new Fighter(this.emit, this.campaign?.data.build);
    this.pattern.reset();
    this.barrage.clear();
    this.releases.clear();
    if (!this.campaign) this.rewards = new Rewards();
    for (const enemy of this.enemies) {
      enemy.directKill = -Infinity;
      enemy.hp = enemy.maxHp;
      enemy.poise = enemy.maxPoise;
      enemy.groggyUntil = 0;
      enemy.lastSwing = enemy.lastHit = -Infinity;
      enemy.respawnAt = Infinity;
    }
    this.field?.deploy(this.campaign?.data.rating.difficulty === 'hard');
    this.field?.reset(this.tick);
    this.campaign?.place(this);
    this.practice?.place(this);
    this.field?.traversal.reset(this);
    this.field?.traversal.restoreEcho(this);
    this.gait.advance(this, 0, 0);
    this.view.update(this, true);
    this.emit({ type: 'RESTART', tick: this.tick });
  }

  private look(input: Controls) {
    if (
      this.locked &&
      this.field &&
      (Math.hypot(this.locked.x - this.x, this.locked.z - this.z) > 34 ||
        !this.field.traversal.clear(this, this.locked))
    )
      this.lock(null);
    if (input.pressed & control.lock && this.locked) {
      this.lock(null);
    } else if (input.pressed & (control.lock | control.cycle)) {
      const after = this.locked?.id ?? 0;
      const available = this.enemies.filter((enemy) => this.canLock(enemy));
      if (this.field && !after)
        available.sort(
          (a, b) =>
            Math.hypot(a.x - this.x, a.z - this.z) - Math.hypot(b.x - this.x, b.z - this.z) ||
            a.id - b.id,
        );
      const target = available.find((enemy) => enemy.id > after) ?? available[0];
      if (target && target !== this.locked) this.lock(target);
    }
    if (this.locked) {
      const angle = Math.atan2(this.locked.x - this.x, this.z - this.locked.z);
      const delta = angle - this.yaw;
      this.yaw += Math.atan2(Math.sin(delta), Math.cos(delta)) * 0.24;
      this.facing = angle;
    } else {
      const turn =
        Number(!!(input.held & control.turnRight)) - Number(!!(input.held & control.turnLeft));
      this.yaw += input.lookX * this.tuning.sensitivity + turn * 2.4 * FIXED_DT;
      this.pitch = Math.max(
        this.field ? -0.5 : 0.28,
        Math.min(0.95, this.pitch + input.lookY * 0.003),
      );
    }
  }

  // 조준은 몸의 정면, 회피 시작각은 이동 경로다. 공중 조향과 공격의 저장각은 따로 둔다.
  private face(angle: number, moving: boolean) {
    const { action, airborne, started } = this.fighter;
    if (action.kind === 'RELEASE_MELEE') this.facing = action.angle;
    else if (this.locked) {
      this.facing = Math.atan2(this.locked.x - this.x, this.z - this.locked.z);
    } else if (action.kind === 'GUARD' || (action.kind === 'ATTACK' && started === this.tick)) {
      this.facing = this.yaw;
    } else if (action.kind === 'LOCOMOTION' || action.kind === 'DODGE') {
      if (!airborne) this.facing = this.yaw;
      else if (moving) this.facing = action.kind === 'DODGE' ? action.angle : angle;
    }
  }

  private move(angle: number, wantsMove: boolean) {
    const { action, sprinting } = this.fighter;
    const dodging = action.kind === 'DODGE';
    const moving =
      dodging || (wantsMove && (action.kind === 'LOCOMOTION' || action.kind === 'GUARD'));
    if (!moving && !this.fighter.airborne) return;
    const direction = dodging ? action.angle : angle;
    const speed = sprinting ? movement.sprintSpeed : this.tuning.walkSpeed;
    const distance = dodging
      ? this.fighter.dodgeDistance
      : speed * FIXED_DT * (action.kind === 'GUARD' ? 0.45 : 1);
    const previousX = this.x,
      previousZ = this.z;
    if (this.fighter.airborne) this.flight.steer(this, angle, wantsMove);
    else {
      this.x += Math.sin(direction) * distance;
      this.z -= Math.cos(direction) * distance;
    }
    for (const enemy of this.enemies) {
      if (enemy.hp <= 0 || enemy.lift > 1.5) continue;
      const dx = this.x - enemy.x,
        dz = this.z - enemy.z;
      if (Math.abs(this.ground - enemy.ground) > 1.8) continue;
      if (dodging && enemy instanceof FieldEnemy && Math.hypot(dx, dz) < 1.46) {
        enemy.push(this, 'dash', action.angle);
        if (enemy.hp <= 0) continue;
      }
      const separation = Math.hypot(this.x - enemy.x, this.z - enemy.z);
      if (separation > 0 && separation < 1.45) {
        this.x = enemy.x + ((this.x - enemy.x) * 1.45) / separation;
        this.z = enemy.z + ((this.z - enemy.z) * 1.45) / separation;
      }
    }
    const radius = Math.hypot(this.x, this.z);
    if (this.field) this.field.move(this, previousX, previousZ);
    else if (radius > ROOM_RADIUS) {
      this.x *= ROOM_RADIUS / radius;
      this.z *= ROOM_RADIUS / radius;
    }
  }

  private swing() {
    const { action, started, polarity } = this.fighter;
    if (action.kind !== 'ATTACK' || this.tick < action.activeAt || this.tick >= action.recoveryAt)
      return;
    for (const enemy of this.enemies) {
      if (enemy.hp <= 0 || enemy.lift > 1.5 || enemy.lastSwing === started) continue;
      if (!withinSwing(enemy.x - this.x, enemy.z - this.z, this.facing, this.tuning.reach))
        continue;
      if (Math.abs(enemy.ground + enemy.lift - this.ground) > 1.8) continue;
      if (this.field && !this.field.traversal.clear(this, enemy)) continue;
      const first = action.firstHit === null;
      if (first && action.aerial && this.fighter.build.cores[polarity] === 'ember')
        this.fighter.stamina = Math.min(this.fighter.maxStamina, this.fighter.stamina + 5);
      action.firstHit ??= this.tick;
      enemy.lastSwing = started;
      const damage =
        lightAttack.profiles[action.comboStep].power *
        (action.aerial ? 1.4 : 1) *
        (action.aerial &&
        this.fighter.switchedInAir &&
        this.fighter.build.cores[polarity] === 'star'
          ? 1.15
          : 1) *
        this.fighter.stats.melee *
        damageScale(
          polarity,
          enemy.polarity,
          this.fighter.stats.oppositeBonus,
          this.fighter.oppositeMultiplier,
        );

      // 이번 일격으로 보호막이 생겼다면 다음 공격부터 문양에 맞는다.
      const night = this.field?.night;
      const shield = night === enemy && night.shielding;
      if (shield && !action.aerial && this.campaign?.data.rating.difficulty === 'easy')
        night.release(polarity, this.tick);
      const contact = enemy.contact(
        this.tick,
        shield ? 0 : damage,
        polarity,
        enemy.x - this.x,
        enemy.z - this.z,
        action.comboStep === 3 ? 0.33 : 0.18,
      );
      if (enemy instanceof FieldEnemy)
        enemy.push(
          this,
          action.aerial ? 'jump' : 'swing',
          Math.atan2(enemy.x - this.x, this.z - enemy.z),
        );
      const drop = action.aerial ? this.flight.drop(this.ground) : 0;
      const f = this.fighter;
      if (
        first &&
        !action.aerial &&
        f.build.cores[polarity] === 'frost' &&
        this.tick - f.parriedAt <= 120 &&
        f.frostUsedAt < f.parriedAt
      )
        f.frostUsedAt = started;
      const poiseDamage =
        f.stats.poise * (action.aerial ? plungePoise(drop) : f.frostUsedAt === started ? 13 : 10);
      enemy.poise -= poiseDamage;
      if (enemy.poise <= 0) {
        enemy.poise = enemy.maxPoise;
        enemy.groggyUntil = Math.max(enemy.groggyUntil, this.tick + 75);
      }
      if (first)
        this.fighter.strike = { tick: this.tick, x: contact.x, y: contact.y, z: contact.z };
      this.emit({
        type: 'MELEE_HIT',
        drop,
        poiseDamage,
        tick: this.tick,
        ...contact,
        first,
        comboStep: action.comboStep,
      });
    }
  }

  private resolveDefeats() {
    for (const enemy of this.enemies) {
      if (enemy.hp > 0 || enemy.lastHit !== this.tick) continue;
      if (this.field?.snow && this.field.eclipse.drones.some((d) => d === enemy)) continue;
      this.emit({
        type: 'DEFEATED',
        tick: this.tick,
        target: enemy.id,
        polarity: enemy.polarity,
        x: enemy.x,
        y: enemy.heightAt(this.tick),
        z: enemy.z,
      });
      if (enemy instanceof FieldEnemy) this.barrage.counters.schedule(this, enemy);
      if (this.practice && enemy instanceof Boss) {
        this.practice.won(this, enemy);
      } else {
        if (enemy !== this.field?.noon) this.rewards.onDefeat(this, enemy);
        if (enemy instanceof Boss) enemy.defeated(this);
      }
      if (this.locked === enemy) this.lock(null);
    }
  }

  get inCombat() {
    return (
      !this.field ||
      !!this.field.boss ||
      this.field.enemies.some((e) => e.hp > 0 && e.mode !== 'idle' && e.mode !== 'return')
    );
  }
  advance(input: Controls) {
    this.tick++;
    if (this.practice?.handle(this, input.pressed)) {
      input.clear();
      return;
    }
    if (input.pressed & control.restart && (!this.field || this.fighter.hp <= 0)) {
      this.respawn();
      input.clear();
      return;
    }
    if (this.fighter.hp <= 0) {
      if (this.tick - this.fighter.fallenAt === 54)
        this.emit({ tick: this.tick, type: 'BLADE_DROP' });
      input.endTick();
      return;
    }
    if (this.campaign?.handle(this, input)) {
      input.clear();
      return;
    }
    if (input.pressed) this.started = true;
    if (this.started && !this.field) this.pattern.start(this.tick);
    const prevX = this.x,
      prevZ = this.z,
      prevGround = this.ground;
    if (!this.field) for (const enemy of this.enemies) enemy.update(this.tick);
    this.field?.clockwork?.step(this);
    this.field?.traversal.carry(this);
    this.look(input);
    const { horizontal, forward } = input;
    const angle = this.yaw + Math.atan2(horizontal, forward);
    const moving = horizontal !== 0 || forward !== 0;
    this.fighter.update(this.tick, input, !!this.locked, angle, moving, {
      combat: this.inCombat,
      available: this.flight.available(this),
    });
    if (this.fighter.launched)
      this.flight.launch(angle, moving, this.field?.traversal.wind(this) ? windBoost : 1);
    if (moving && !this.fighter.launched && input.pressed & control.dodge)
      this.flight.dash(this, angle);
    if (this.fighter.requestedRelease) {
      this.view.update(this);
      this.releases.cast(this, this.fighter.requestedRelease);
    }
    this.move(angle, moving);
    this.field?.slide(this);
    this.field?.rift?.step(this);
    if (this.field) this.field.traversal.advance(this);
    else this.flight.advance(this, 0);
    this.face(angle, moving);
    const dx = this.x - prevX,
      dz = this.z - prevZ;
    const distance = Math.hypot(dx, dz);
    this.stride += distance;
    const moved = distance > 0.0005;
    if (this.moving !== moved) {
      this.moving = moved;
      this.emit({ type: this.moving ? 'MOVE_START' : 'MOVE_STOP', tick: this.tick });
    }
    this.gait.advance(this, dx, dz, distance);
    if (!this.fighter.airborne) this.campaign?.collect(this);
    this.swing();
    this.releases.update(this);
    // 보스와 훈련장은 처치를 먼저 반영한다. 필드는 돌진 낙사까지 모아 한 번만 정산한다.
    if (this.field && !this.field.boss) {
      this.field.update(this);
      this.resolveDefeats();
      this.field.checkClear(this);
    } else {
      this.resolveDefeats();
      if (!this.field) this.pattern.update(this);
      else if (!this.practice?.result) this.field.update(this);
    }
    if (this.locked && this.locked.hp <= 0) this.lock(null);
    this.barrage.update(this, prevX, prevZ, prevGround);
    this.fighter.finishTick();
    if (this.fighter.hp <= 0) {
      this.moving = false;
      this.fighter.fall();
      this.barrage.clear();
      this.releases.clear();
      this.rewards.combo = emptyCombo;
      this.fighter.gauge = 0;
      if (this.practice) this.practice.result = 'lost';
      else this.campaign?.fall(this);
      this.emit({ type: 'FALLEN', tick: this.tick });
    }
    this.view.update(this);
    input.endTick();
  }
}
