import { lightAttack, movement, stamina } from '../domain/combat/constants';
import { isRhythmWindow, switchSword, type PlayerAction } from '../domain/combat/player';
import type { Polarity } from '../domain/combat/polarity';
import { seconds, type Seconds } from '../domain/shared/units';
import { control, type Controls } from './controls';
import type { Emit } from './events';
import { HZ, FIXED_DT } from './fixedLoop';
import { InputBuffer } from './inputBuffer';

type ComboStep = 1 | 2 | 3;
type Attack = {
  kind: 'ATTACK';
  comboStep: ComboStep;
  activeAt: number;
  recoveryAt: number;
  end: number;
  firstHit: number | null;
};
type Action =
  | { kind: 'LOCOMOTION' }
  | { kind: 'DODGE'; isStep: boolean; angle: number; duration: number }
  | { kind: 'GUARD' }
  | Attack;

const idle = { kind: 'LOCOMOTION' } as const;
const ticks = (duration: Seconds) => Math.round(duration * HZ);
const actionMask = control.switch | control.dodge | control.guard | control.attack;

export class Fighter {
  polarity: Polarity = 'white';
  stamina: number = stamina.initialMax;
  maxStamina: number = stamina.initialMax;
  action: Action = idle;
  started = 0;
  now = 0;
  sprinting = false;
  switchAt = 0;
  lastRhythm = -Infinity;
  private recoverAt = 0;
  private chainUntil = 0;
  private nextStep: ComboStep = 1;
  private readonly pending = new InputBuffer();

  constructor(private readonly emit: Emit) {}

  get age() {
    return this.now - this.started;
  }

  // 틱 차이로 경과를 산출하므로 가드 유지 중 0.18초 창이 다시 열리지 않는다.
  snapshot(): PlayerAction {
    const a = this.action;
    switch (a.kind) {
      case 'LOCOMOTION':
        return idle;
      case 'GUARD':
        return { kind: 'GUARD', elapsed: seconds(this.age / HZ) };
      case 'DODGE':
        return { kind: 'DODGE', elapsed: seconds(this.age / HZ), isStep: a.isStep };
      case 'ATTACK':
        return {
          kind: 'ATTACK',
          comboStep: a.comboStep,
          phase:
            this.now < a.activeAt ? 'startup' : this.now < a.recoveryAt ? 'active' : 'recovery',
          sinceHit: a.firstHit === null ? null : seconds((this.now - a.firstHit) / HZ),
        };
    }
  }

  get rhythmReady() {
    return (
      this.action.kind === 'ATTACK' && this.now >= this.switchAt && isRhythmWindow(this.snapshot())
    );
  }

  private changeSword() {
    const change = switchSword({
      action: this.snapshot(),
      polarity: this.polarity,
      switchCooldown: seconds(Math.max(0, this.switchAt - this.now) / HZ),
    });
    if (!change) return false;
    this.pending.consume(control.switch);
    this.polarity = change.to;
    this.switchAt = this.now + ticks(change.cooldown);
    const before = this.stamina;
    if (change.isRhythm) {
      this.lastRhythm = this.now;
      this.action = idle;
      this.stamina = Math.min(this.maxStamina, before + change.staminaGain);
    }
    this.emit({
      type: change.type,
      tick: this.now,
      to: this.polarity,
      isRhythm: change.isRhythm,
      staminaGain: this.stamina - before,
    });
    return true;
  }

  private expire(held: number) {
    const a = this.action;
    if (
      (a.kind === 'DODGE' && this.age >= a.duration) ||
      (a.kind === 'ATTACK' && this.now >= a.end) ||
      (a.kind === 'GUARD' && !(held & control.guard))
    )
      this.action = idle;
  }

  private spend(cost: number) {
    this.stamina -= cost;
    this.recoverAt = this.now + ticks(movement.recoveryDelay);
  }

  private startAttack() {
    const step = this.now <= this.chainUntil ? this.nextStep : 1;
    const profile = lightAttack.profiles[step];
    if (this.stamina <= profile.cost) return false;
    this.spend(profile.cost);
    const activeAt = this.now + ticks(profile.startup);
    const recoveryAt = activeAt + ticks(profile.active);
    const end = recoveryAt + ticks(profile.recovery);
    this.action = { kind: 'ATTACK', comboStep: step, activeAt, recoveryAt, end, firstHit: null };
    this.started = this.now;
    this.chainUntil = end + ticks(lightAttack.chainGrace);
    this.nextStep = step === 1 ? 2 : step === 2 ? 3 : 1;
    this.pending.consume(control.attack);
    this.emit({ type: 'ATTACK_START', tick: this.now, comboStep: step });
    return true;
  }

  private chooseAction(held: number, locked: boolean, angle: number) {
    const pending = this.pending;
    if (pending.has(control.switch) && this.rhythmReady && this.changeSword()) return;

    if (this.action.kind === 'LOCOMOTION' || this.action.kind === 'GUARD') {
      if (pending.has(control.dodge) && this.stamina > movement.dodgeCost) {
        pending.consume(control.dodge);
        this.spend(movement.dodgeCost);
        this.action = {
          kind: 'DODGE',
          isStep: locked,
          angle,
          duration: ticks(locked ? movement.stepDuration : movement.rollDuration),
        };
        this.started = this.now;
        this.chainUntil = 0;
        this.emit({ type: 'DODGE', tick: this.now, isStep: locked });
        return;
      }
      if (
        this.action.kind === 'LOCOMOTION' &&
        (pending.has(control.guard) || held & control.guard)
      ) {
        pending.consume(control.guard);
        this.action = { kind: 'GUARD' };
        this.started = this.now;
        this.emit({ type: 'GUARD_START', tick: this.now });
        return;
      }
      if (this.action.kind === 'LOCOMOTION' && pending.has(control.attack) && this.startAttack())
        return;
    }
    if (pending.has(control.switch)) this.changeSword();
  }

  update(tick: number, input: Controls, locked: boolean, angle: number, moving: boolean) {
    this.now = tick;
    this.expire(input.held);
    if (input.cancelled) this.pending.clear();
    this.pending.push(input.pressed & actionMask, tick);
    this.chooseAction(input.held, locked, angle);
    this.sprinting =
      moving &&
      !!(input.held & control.dodge) &&
      this.action.kind === 'LOCOMOTION' &&
      this.stamina > 1;
    if (this.sprinting) this.spend(movement.sprintCostPerSecond * FIXED_DT);
    else if (tick >= this.recoverAt && this.lastRhythm !== tick) {
      const rate =
        this.action.kind === 'GUARD'
          ? stamina.guardRecoveryPerSecond
          : this.action.kind === 'LOCOMOTION'
            ? stamina.recoveryPerSecond
            : 0;
      this.stamina = Math.min(this.maxStamina, this.stamina + rate * FIXED_DT);
    }
  }

  get dodgeDistance() {
    const a = this.action;
    if (a.kind !== 'DODGE') return 0;
    const distance = a.isStep ? movement.stepDistance : movement.rollDistance;
    // 앞쪽 가속이 강하고 착지할수록 짧아진다. 각 틱의 이동 합계는 고정이다.
    const remaining = 1 - this.age / a.duration;
    return (distance * (2 * remaining - 1 / a.duration)) / a.duration;
  }
}
