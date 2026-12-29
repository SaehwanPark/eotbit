import { lightAttack, movement, stamina, release, offense } from '../domain/combat/constants';
import { initialBuild, attributes, type Build } from '../domain/progression/growth';
import { releaseThreshold, type Release } from '../domain/combat/release';
import {
  applyDefense,
  resolveDefense,
  type IncomingAttack,
  type DefenseEvent,
} from '../domain/combat/defense';
import { isRhythmWindow, switchSword, type PlayerAction } from '../domain/combat/player';
import type { Polarity } from '../domain/combat/polarity';
import { seconds, type Seconds } from '../domain/shared/units';
import { control, type Controls } from './controls';
import type { Enemy } from './enemyRuntime';
import type { Emit, ShotContact } from './events';
import { HZ, FIXED_DT } from './fixedLoop';
import { InputBuffer } from './inputBuffer';

type ComboStep = 1 | 2 | 3;
type DefenseSource = IncomingAttack['kind'] | 'wave';
type Attack = {
  kind: 'ATTACK';
  comboStep: ComboStep;
  aerial: boolean;
  activeAt: number;
  recoveryAt: number;
  end: number;
  firstHit: number | null;
};
type Action =
  | { kind: 'LOCOMOTION' }
  | { kind: 'GUARD_BREAK'; end: number }
  | { kind: 'DODGE'; isStep: boolean; angle: number; duration: number }
  | { kind: 'GUARD' }
  | { kind: 'RELEASE_RANGED'; castPolarity: Polarity; end: number }
  | {
      kind: 'RELEASE_MELEE';
      castPolarity: Polarity;
      target: Enemy | null;
      angle: number;
      power: number;
      multiplier: number;
      activeAt: number;
      recoveryAt: number;
      end: number;
      hit: boolean;
    }
  | Attack;

const idle = { kind: 'LOCOMOTION' } as const;
const ticks = (duration: Seconds) => Math.round(duration * HZ);
const actionMask =
  control.switch | control.dodge | control.guard | control.attack | control.ranged | control.melee;

function attackSnapshot(action: Attack, tick: number): PlayerAction {
  return {
    kind: 'ATTACK',
    comboStep: action.comboStep,
    phase: tick < action.activeAt ? 'startup' : tick < action.recoveryAt ? 'active' : 'recovery',
    sinceHit: action.firstHit === null ? null : seconds((tick - action.firstHit) / HZ),
  };
}

// 첫 0.1초에 출발을 가속하되 그 뒤의 이동 거리와 무적 창은 유지한다.
function dashProgress(age: number, duration: number, boost: number) {
  const t = age / duration;
  const u = Math.min(1, age / ticks(movement.launch));
  return 1 - (1 - t) ** 2 + boost * u * (1 - u) ** 2;
}

export class Fighter {
  hp = 100;
  requestedRelease: 'ranged' | 'melee' | null = null;
  deniedAt = -Infinity;
  gauge = 0;
  absorbed = 0;
  overflow = 0;
  storeCharge(color: Polarity, amount: number) {
    const current = this.polarity === color;
    const charged = (current ? this.gauge : this.reserve[color]) + amount;
    this.overflow += Math.max(0, charged - offense.fullGauge);
    const kept = Math.min(offense.fullGauge, charged);
    if (current) this.gauge = kept;
    else this.reserve[color] = kept;
  }
  private reserve = { white: 0, black: 0 };
  auraUntil = 0;
  lastDefense: DefenseEvent['type'] | null = null;
  lastDefenseSource: DefenseSource | null = null;
  defenseAt = -Infinity;
  reaction: {
    kind: 'HIT' | 'PIERCE' | 'BLOCK' | 'GUARD_BREAK';
    source: DefenseSource;
    tick: number;
    angle: number;
  } | null = null;
  frostUsedAt = -Infinity;
  parriedAt = -Infinity;
  strike: {
    tick: number;
    x: number;
    y: number;
    z: number;
    center?: { x: number; z: number };
  } | null = null;
  fallenAt = -Infinity;
  fatalPierce: {
    source: 'projectile' | 'beam' | 'wave';
    attack: Polarity;
    saber: Polarity;
  } | null = null;
  lastDamage = -Infinity;
  perfectBeamAt = -Infinity;
  private guardRegenDue = false;
  private guardPressedAt = 0;
  polarity: Polarity = 'white';
  stamina: number = stamina.initialMax;
  maxStamina: number = stamina.initialMax;
  action: Action = idle;
  started = 0;
  now = 0;
  sprinting = false;
  private winded = false;
  switchAt = 0;
  lastSwitch = -Infinity;
  lastRhythm = -Infinity;
  lastRhythmGain = 0;
  afterimageUntil = 0;
  private recoverAt = 0;
  private chainUntil = 0;
  private nextStep: ComboStep = 1;
  private readonly pending = new InputBuffer();

  readonly stats: ReturnType<typeof attributes>;

  constructor(
    private readonly emit: Emit,
    readonly build: Build = initialBuild,
  ) {
    this.stats = attributes(build);
    this.hp = this.stats.maxHp;
    this.stamina = this.maxStamina = this.stats.maxStamina;
  }

  get age() {
    return this.now - this.started;
  }

  get oppositeMultiplier() {
    return this.now < this.afterimageUntil && this.build.cores[this.polarity] === 'afterimage'
      ? 1.2
      : 1;
  }

  // 틱 차이로 경과를 산출하므로 가드 유지 중 0.18초 창이 다시 열리지 않는다.
  snapshot(): PlayerAction {
    const a = this.action;
    switch (a.kind) {
      case 'LOCOMOTION':
        return idle;
      case 'GUARD':
        return { kind: 'GUARD', elapsed: seconds(this.age / HZ) };
      case 'GUARD_BREAK':
        return { kind: 'GUARD_BREAK', remaining: seconds((a.end - this.now) / HZ) };
      case 'RELEASE_MELEE':
      case 'RELEASE_RANGED':
        if (a.kind === 'RELEASE_MELEE' && this.now >= a.recoveryAt)
          return { kind: 'RELEASE_RECOVERY', remaining: seconds((a.end - this.now) / HZ) };
        return { kind: a.kind, castPolarity: a.castPolarity };
      case 'DODGE':
        return { kind: 'DODGE', elapsed: seconds(this.age / HZ), isStep: a.isStep };
      case 'ATTACK':
        return attackSnapshot(a, this.now);
    }
  }

  get rhythmReady() {
    return (
      this.action.kind === 'ATTACK' && this.now >= this.switchAt && isRhythmWindow(this.snapshot())
    );
  }

  // 지금 전환할 수 있어도 화면을 보고 누른 키는 빨라야 다음 틱에 처리된다.
  get rhythmCueReady() {
    const next = this.now + 1;
    return (
      this.action.kind === 'ATTACK' &&
      this.rhythmReady &&
      next < this.action.end &&
      isRhythmWindow(attackSnapshot(this.action, next))
    );
  }

  get hasDodgeStamina() {
    return this.stamina > movement.dodgeCost;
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
    this.storeCharge(change.to, this.reserve[change.to]);
    this.reserve[change.to] = 0;
    this.lastSwitch = this.now;
    this.switchAt = this.now + ticks(change.cooldown);
    const before = this.stamina;
    if (change.isRhythm) {
      this.lastRhythm = this.now;
      this.action = idle;
      const bonus = this.build.cores[this.polarity] === 'afterimage';
      if (bonus) this.afterimageUntil = this.now + 2 * HZ;
      this.stamina = Math.min(
        this.maxStamina,
        before + change.staminaGain + this.stats.rhythm + (bonus ? 6 : 0),
      );
      this.lastRhythmGain = this.stamina - before;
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
      ('end' in a && this.now >= a.end) ||
      (a.kind === 'GUARD' && !(held & control.guard))
    )
      this.action = idle;
  }

  private spend(cost: number) {
    this.stamina -= cost;
    this.recoverAt = this.now + ticks(movement.recoveryDelay);
  }

  cast(result: Release, angle: number, target: Enemy | null = null) {
    this.started = this.now;
    this.chainUntil = 0;
    this.gauge -= result.gaugeCost;
    this.recoverAt = this.now;
    const { castPolarity } = result;
    if (result.type === 'FIRE_HOMING_BARRAGE') {
      this.action = {
        kind: 'RELEASE_RANGED',
        castPolarity,
        end: this.now + ticks(release.barrageCast),
      };
    } else {
      const activeAt = this.now + ticks(release.slashWindup);
      const recoveryAt = activeAt + ticks(release.slashDuration);
      this.action = {
        kind: 'RELEASE_MELEE',
        castPolarity,
        target,
        power: result.power,
        multiplier: this.oppositeMultiplier,
        angle,
        activeAt,
        recoveryAt,
        end: recoveryAt + ticks(result.missRecovery),
        hit: false,
      };
    }
  }

  private startAttack(aerial = false) {
    const step = !aerial && this.now <= this.chainUntil ? this.nextStep : 1;
    const profile = lightAttack.profiles[step];
    if (this.stamina <= profile.cost) return false;
    this.spend(profile.cost);
    const activeAt = this.now + ticks(profile.startup);
    const recoveryAt = activeAt + ticks(profile.active);
    const end = recoveryAt + ticks(profile.recovery);
    this.action = {
      kind: 'ATTACK',
      aerial,
      comboStep: step,
      activeAt,
      recoveryAt,
      end,
      firstHit: null,
    };
    this.started = this.now;
    this.chainUntil = aerial ? 0 : end + ticks(lightAttack.chainGrace);
    this.nextStep = step === 1 ? 2 : step === 2 ? 3 : 1;
    this.pending.consume(control.attack);
    this.emit({ type: 'ATTACK_START', tick: this.now, comboStep: step });
    return true;
  }

  launched = false;
  airborne = false;
  switchedInAir = false;
  private attacked = false;
  interruptedPlungeAt = -Infinity;
  private recoverLanding = 0;
  private jumpUntil = -1;

  get recoveringLanding() {
    return this.now < this.recoverLanding;
  }

  land(cause: 'ground' | 'retry') {
    // 이동과 착지가 타격 검사보다 먼저다. 첫 가격 예정 틱에 닿아도 한 번도 베지 못한다.
    const { action, now } = this;
    this.interruptedPlungeAt =
      cause === 'ground' && action.kind === 'ATTACK' && action.aerial && now <= action.activeAt
        ? now
        : -Infinity;
    this.airborne = false;
    this.switchedInAir = false;
    if (this.now <= this.jumpUntil) this.jumpUntil = this.now + (this.attacked ? 12 : 1);
    if (this.attacked) {
      this.recoverLanding = this.now + 12;
      if (this.action.kind === 'ATTACK') this.action = idle;
    }
    this.attacked = false;
    this.emit({ type: 'LAND', tick: this.now });
  }

  takeOff(inCombat: boolean, canJump: boolean) {
    if (
      !canJump ||
      this.now > this.jumpUntil ||
      this.recoveringLanding ||
      this.action.kind !== 'LOCOMOTION'
    )
      return false;
    if (inCombat && this.stamina < 10) return false;
    if (inCombat) this.spend(10);
    this.jumpUntil = -1;
    this.airborne = true;
    this.chainUntil = 0;
    this.emit({ type: 'JUMP', tick: this.now });
    return true;
  }

  private chooseAction(held: number, locked: boolean, angle: number) {
    const pending = this.pending;
    if (this.recoveringLanding) return;
    if (this.airborne) {
      pending.consume(control.guard | control.dodge | control.ranged | control.melee);
      if (pending.has(control.switch) && this.changeSword()) this.switchedInAir = true;
      if (!this.attacked && pending.has(control.attack) && this.action.kind === 'LOCOMOTION')
        this.attacked = this.startAttack(true);
      pending.consume(control.attack);
      return;
    }
    if (pending.has(control.switch) && this.rhythmReady && this.changeSword()) return;

    if (this.action.kind === 'LOCOMOTION' || this.action.kind === 'GUARD') {
      if (pending.has(control.dodge) && this.hasDodgeStamina) {
        pending.consume(control.dodge);
        this.spend(movement.dodgeCost);
        this.action = {
          kind: 'DODGE',
          isStep: locked,
          angle,
          duration: ticks(locked ? movement.stepDuration : movement.freeDashDuration),
        };
        this.started = this.now;
        this.chainUntil = 0;
        this.emit({ type: 'DODGE', tick: this.now, isStep: locked });
        return;
      }
      if (
        pending.has(control.guard) ||
        (this.action.kind === 'LOCOMOTION' && held & control.guard)
      ) {
        if (pending.has(control.guard)) this.guardPressedAt = this.now;
        pending.consume(control.guard);
        this.action = { kind: 'GUARD' };
        this.started = this.guardPressedAt;
        this.emit({ type: 'GUARD_START', tick: this.now });
        return;
      }
      if (
        this.action.kind === 'LOCOMOTION' &&
        (pending.has(control.ranged) || pending.has(control.melee))
      ) {
        const ranged = pending.has(control.ranged);
        pending.consume(control.ranged | control.melee);
        if (this.gauge >= releaseThreshold) {
          this.requestedRelease = ranged ? 'ranged' : 'melee';
          return;
        }
        this.deniedAt = this.now;
        this.emit({ type: 'RELEASE_DENIED', tick: this.now });
      }
      if (this.action.kind === 'LOCOMOTION' && pending.has(control.attack) && this.startAttack())
        return;
    }
    if (pending.has(control.switch)) this.changeSword();
  }

  update(
    tick: number,
    input: Controls,
    locked: boolean,
    angle: number,
    moving: boolean,
    jump?: { combat: boolean; available: boolean },
  ) {
    this.now = tick;
    this.requestedRelease = null;
    this.expire(input.held | input.padHeld);
    if (input.pressed & control.guard) this.guardPressedAt = tick;
    if (input.cancelled) {
      this.pending.clear();
      this.jumpUntil = -1;
    }
    const held = input.movement(tick);
    if (input.pressed & control.jump) this.jumpUntil = tick + 9;
    this.launched = jump ? this.takeOff(jump.combat, jump.available) : false;
    this.pending.push(input.pressed & actionMask, tick);
    this.chooseAction(held, locked, angle);
    if (this.requestedRelease) {
      this.sprinting = false;
      return;
    }
    const wantsSprint =
      moving && !this.airborne && !!(held & control.dodge) && this.action.kind === 'LOCOMOTION';
    const sprintCost = movement.sprintCostPerSecond * FIXED_DT;
    // 소진 뒤 질주 입력 유지 중에 회복 한 틱마다 보폭이 바뀌지 않도록 1초분을 모은다.
    if (!(held & control.dodge) || this.stamina >= movement.sprintCostPerSecond)
      this.winded = false;
    else if (wantsSprint && this.stamina <= sprintCost + 1e-8) this.winded = true;
    this.sprinting = wantsSprint && !this.winded;
    this.guardRegenDue = this.action.kind === 'GUARD' && tick >= this.recoverAt;
    if (this.sprinting) this.spend(sprintCost);
    else if (
      tick >= this.recoverAt &&
      this.lastRhythm !== tick &&
      (this.action.kind === 'LOCOMOTION' || this.action.kind === 'GUARD_BREAK')
    ) {
      this.stamina = Math.min(
        this.maxStamina,
        this.stamina + stamina.recoveryPerSecond * this.stats.regen * FIXED_DT,
      );
    }
  }

  fall() {
    this.fallenAt = this.now;
    this.action = idle;
    this.auraUntil = 0;
    this.lastRhythm = -Infinity;
    this.sprinting = false;
    this.pending.clear();
  }

  defend(incoming: IncomingAttack, inGuardArc: boolean, angle = 0, shot?: ShotContact) {
    const event = resolveDefense(
      {
        action: this.snapshot(),
        polarity: this.polarity,
        inGuardArc,
        auraActive: this.now < this.auraUntil,
      },
      incoming,
    );
    const beamRecovery = incoming.kind === 'beam' && this.guardRegenDue;
    const result = applyDefense(
      this,
      event,
      beamRecovery ? FIXED_DT : undefined,
      this.stats,
      this.build.cores[this.polarity],
    );
    if (beamRecovery) this.guardRegenDue = false;
    // 지속 빔은 반동과 이벤트가 없는 틱에도 체력을 소진할 수 있다.
    if (this.hp > 0 && result.hp === 0 && event.type === 'PIERCE' && 'polarity' in incoming) {
      this.fatalPierce = {
        source: incoming.kind === 'projectile' && incoming.wave ? 'wave' : incoming.kind,
        attack: incoming.polarity,
        saber: this.polarity,
      };
    }
    this.hp = result.hp;
    this.stamina = result.stamina;
    this.absorbed += result.gained;
    this.overflow += result.overflow;
    this.gauge = result.gauge;
    if (event.type === 'ENEMY_PARRIED') this.parriedAt = this.now;
    if (
      (event.type === 'PERFECT_ABSORB' || event.type === 'PERFECT_BEAM') &&
      this.build.cores[this.polarity] === 'tide'
    ) {
      const other = this.polarity === 'white' ? 'black' : 'white';
      this.storeCharge(other, 5);
    }
    if (event.type === 'PERFECT_ABSORB') this.auraUntil = this.now + ticks(event.aura);
    if (event.type === 'PERFECT_BEAM') this.perfectBeamAt = this.now;
    if (event.damage > 0) this.lastDamage = this.now;
    if (result.guardBreak) {
      this.guardRegenDue = false;
      this.started = this.now;
      this.action = { kind: 'GUARD_BREAK', end: this.now + ticks(result.guardBreak.remaining) };
      this.recoverAt = this.now + ticks(result.guardBreak.recoveryDelay);
      this.emit({ type: 'GUARD_BREAK', tick: this.now });
    }
    const source = incoming.kind === 'projectile' && incoming.wave ? 'wave' : incoming.kind;
    // 판정과 별개로 한 번의 충격에만 자세를 싣는다. 지속 피해로 반동을 다시 시작하지 않는다.
    const kind = result.guardBreak ? 'GUARD_BREAK' : event.type;
    if (kind === 'GUARD_BREAK' || kind === 'BLOCK' || kind === 'HIT' || kind === 'PIERCE') {
      const entry =
        incoming.kind !== 'beam' ||
        incoming.contact.kind === 'entry' ||
        this.lastDefense !== event.type;
      if (
        result.guardBreak ||
        (entry && (!this.reaction || this.now - this.reaction.tick >= 8 || this.hp <= 0))
      )
        this.reaction = { kind, tick: this.now, angle, source };
    }
    // 빔의 매 틱 수치는 상태로 조회하고 진입 및 판정이 달라진 순간만 알린다.
    if (
      incoming.kind !== 'beam' ||
      incoming.contact.kind === 'entry' ||
      event.type !== this.lastDefense
    ) {
      this.emit({
        type: event.type,
        tick: this.now,
        source: incoming.kind,
        ...('enemyId' in incoming ? { enemyId: incoming.enemyId } : {}),
        ...(incoming.kind !== 'beam' ? { incomingAngle: angle } : {}),
        ...(shot ? { shot } : {}),
        ...(incoming.kind === 'projectile' && incoming.counterGauge ? { counter: true } : {}),
        damage: event.damage,
        stamina: this.stamina,
        gauge: this.gauge,
      });
    }
    this.defenseAt = this.now;
    this.lastDefense = event.type;
    this.lastDefenseSource = source;
    return event;
  }

  finishTick() {
    if (this.guardRegenDue)
      this.stamina = Math.min(
        this.maxStamina,
        this.stamina + stamina.guardRecoveryPerSecond * this.stats.regen * FIXED_DT,
      );
    this.guardRegenDue = false;
  }

  get dodgeDistance() {
    const a = this.action;
    if (a.kind !== 'DODGE') return 0;
    const distance = a.isStep ? movement.stepDistance : movement.freeDashDistance;
    const boost = a.isStep ? 0.38 : 0.18;
    return (
      distance *
      (dashProgress(this.age + 1, a.duration, boost) - dashProgress(this.age, a.duration, boost))
    );
  }
}
