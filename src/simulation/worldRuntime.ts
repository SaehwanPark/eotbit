import { lightAttack, movement } from '../domain/combat/constants';
import { damageScale } from '../domain/combat/polarity';
import { entityId } from '../domain/shared/units';
import { withinSwing } from './collisionSweep';
import { Barrage } from './barrage';
import { TrainingPattern } from './trainingPattern';
import { type Controls, control } from './controls';
import { Enemy } from './enemyRuntime';
import type { Emit } from './events';
import { Fighter } from './fighter';
import { FIXED_DT } from './fixedLoop';

export type { GameEvent } from './events';
export const ROOM_RADIUS = 13;

export class World {
  tick = 0;
  x = 0;
  z = 5;
  yaw = 0;
  pitch = 0.49;
  facing = 0;
  moving = false;
  stride = 0;
  locked: Enemy | null = null;
  fighter: Fighter;
  readonly pattern = new TrainingPattern(new Enemy(entityId(1), 0, -2.5, 'black', 260));
  readonly enemies = [this.pattern.enemy];
  readonly barrage = new Barrage();
  started = false;
  readonly tuning = {
    walkSpeed: Number(movement.walkSpeed),
    reach: Number(lightAttack.reach),
    sensitivity: 0.004,
  };

  constructor(
    readonly seed: number,
    readonly emit: Emit,
  ) {
    this.fighter = new Fighter(emit);
  }

  private lock(enemy: Enemy | null) {
    this.locked = enemy;
    this.emit({ tick: this.tick, type: 'LOCK', target: enemy?.id ?? null });
  }

  inFront(dx: number, dz: number) {
    return dx * Math.sin(this.facing) - dz * Math.cos(this.facing) >= 0;
  }

  private restart() {
    this.x = this.facing = this.yaw = this.stride = 0;
    this.z = 5;
    this.pitch = 0.49;
    this.started = this.moving = false;
    this.locked = null;
    this.fighter = new Fighter(this.emit);
    this.pattern.reset();
    this.barrage.clear();
    for (const enemy of this.enemies) {
      enemy.hp = enemy.maxHp;
      enemy.groggyUntil = 0;
      enemy.lastSwing = enemy.lastHit = -Infinity;
      enemy.respawnAt = Infinity;
    }
    this.emit({ type: 'RESTART', tick: this.tick });
  }

  private look(input: Controls) {
    if (input.pressed & control.lock) {
      if (this.locked) this.lock(null);
      else {
        const target = this.enemies.find((enemy) => enemy.hp > 0);
        if (target) this.lock(target);
      }
    }
    if (this.locked) {
      const angle = Math.atan2(this.locked.x - this.x, this.z - this.locked.z);
      const delta = angle - this.yaw;
      this.yaw += Math.atan2(Math.sin(delta), Math.cos(delta)) * 0.24;
      this.facing = angle;
    } else {
      this.yaw += input.lookX * this.tuning.sensitivity;
      this.pitch = Math.max(0.28, Math.min(0.95, this.pitch + input.lookY * 0.003));
    }
  }

  private move(angle: number, wantsMove: boolean) {
    const { action, sprinting } = this.fighter;
    const dodging = action.kind === 'DODGE';
    const moving =
      dodging || (wantsMove && (action.kind === 'LOCOMOTION' || action.kind === 'GUARD'));
    if (moving !== this.moving) {
      this.moving = moving;
      this.emit({ type: moving ? 'MOVE_START' : 'MOVE_STOP', tick: this.tick });
    }
    if (!this.locked) {
      if (
        action.kind === 'GUARD' ||
        (action.kind === 'ATTACK' && this.fighter.started === this.tick)
      )
        this.facing = this.yaw;
      else if (moving) this.facing = dodging ? action.angle : angle;
    }
    if (!moving) return;
    const direction = dodging ? action.angle : angle;
    const speed = sprinting ? movement.sprintSpeed : this.tuning.walkSpeed;
    const distance = dodging
      ? this.fighter.dodgeDistance
      : speed * FIXED_DT * (action.kind === 'GUARD' ? 0.45 : 1);
    this.x += Math.sin(direction) * distance;
    this.z -= Math.cos(direction) * distance;
    for (const enemy of this.enemies) {
      if (enemy.hp <= 0) continue;
      const dx = this.x - enemy.x,
        dz = this.z - enemy.z;
      const separation = Math.hypot(dx, dz);
      if (separation > 0 && separation < 1.45) {
        this.x = enemy.x + (dx * 1.45) / separation;
        this.z = enemy.z + (dz * 1.45) / separation;
      }
    }
    const radius = Math.hypot(this.x, this.z);
    if (radius > ROOM_RADIUS) {
      this.x *= ROOM_RADIUS / radius;
      this.z *= ROOM_RADIUS / radius;
    }
    this.stride += distance;
  }

  private swing() {
    const { action, started, polarity } = this.fighter;
    if (action.kind !== 'ATTACK' || this.tick < action.activeAt || this.tick >= action.recoveryAt)
      return;
    for (const enemy of this.enemies) {
      if (enemy.hp <= 0 || enemy.lastSwing === started) continue;
      if (!withinSwing(enemy.x - this.x, enemy.z - this.z, this.facing, this.tuning.reach))
        continue;
      action.firstHit ??= this.tick;
      enemy.lastSwing = started;
      const damage =
        lightAttack.profiles[action.comboStep].power * damageScale(polarity, enemy.polarity);
      enemy.hurt(damage, this.tick);
      this.emit({
        type: 'MELEE_HIT',
        tick: this.tick,
        target: enemy.id,
        comboStep: action.comboStep,
        damage,
      });
      if (enemy.hp === 0) {
        this.emit({
          type: 'DEFEATED',
          tick: this.tick,
          target: enemy.id,
          polarity: enemy.polarity,
        });
        if (this.locked === enemy) this.lock(null);
      }
    }
  }

  advance(input: Controls) {
    this.tick++;
    if (input.pressed & control.restart) {
      this.restart();
      input.clear();
      return;
    }
    if (this.fighter.hp <= 0) {
      input.endTick();
      return;
    }
    if (input.pressed) this.started = true;
    if (this.started) this.pattern.start(this.tick);
    const prevX = this.x,
      prevZ = this.z;
    for (const enemy of this.enemies) enemy.update(this.tick);
    this.look(input);
    const horizontal =
      Number(!!(input.held & control.right)) - Number(!!(input.held & control.left));
    const forward =
      Number(!!(input.held & control.forward)) - Number(!!(input.held & control.back));
    const angle = this.yaw + Math.atan2(horizontal, forward);
    const moving = horizontal !== 0 || forward !== 0;
    this.fighter.update(this.tick, input, !!this.locked, angle, moving);
    this.move(angle, moving);
    this.swing();
    this.pattern.update(this);
    this.barrage.update(this, prevX, prevZ);
    this.fighter.finishTick();
    if (this.fighter.hp <= 0) {
      this.moving = false;
      this.barrage.clear();
      this.emit({ type: 'FALLEN', tick: this.tick });
    }
    input.endTick();
  }
}
