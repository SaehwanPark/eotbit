import { rightBoundExit } from './boundExit';
import { ForwardTransfer } from './forward';
import type { ShotContact } from '../../../simulation/events';
import type { Enemy } from '../../../simulation/enemyRuntime';
import type { World } from '../../../simulation/worldRuntime';
import { stagger, kneel, drop } from './collapse';
import { Heading, local, rebase } from './heading';
import { blend, study, type Pose } from './pose';
import {
  Locomotion,
  bound,
  gait,
  lockedPush,
  catchPlunge,
  pushFromPlunge,
  shotPush,
} from './locomotion';
import { flight, plunge, land } from './air';
import { cut, release } from './strikes';
import { Pressure, reignite, unloadGuard, unloadParry, type Round } from './brace';
import { Swivel } from './arms';
import { meet, receiveStrike, clearGround, cooling } from './contact';
import { fit } from './fit';
import { SideStep } from './sideStep';
import { groundFeet } from './footing';
import { settle } from './legs';

type Transition = { tick: number; from: Pose };
type Key = Transition & {
  forwardJump: boolean;
  sprintShot: boolean;
  finishShot: ReturnType<Locomotion['finishShot']>;
  shotPush: ReturnType<typeof shotPush> | undefined;
  plungeStop: boolean;
  plungePush: boolean;
  push?: ReturnType<typeof lockedPush>;
  ranges?: Map<Enemy, number>;
  state: string;
  braking: boolean;
  plant: boolean;
  compact: boolean;
};
type Drawing = ReturnType<typeof fit> & { pose: Pose; face: number; cooling: boolean };

export class WindMotion {
  private readonly body = new Heading();
  private readonly steps = new Locomotion();
  private rightBound = false;
  private opening: SideStep | undefined;
  private twist = new Swivel();
  private resistance = new Pressure();
  private owner: World['fighter'] | undefined;
  private last: Drawing | undefined;
  private key: Key | undefined;
  private takeoff: Transition | undefined;
  private landing: (Transition & { plunge: boolean }) | undefined;
  private tick = -Infinity;
  private stepTick = -Infinity;
  private round: Round | undefined;

  struck({ fighter, tick, facing }: World, shot: ShotContact) {
    const { reaction, airborne, action } = fighter;
    if (
      this.round?.tick === tick ||
      reaction?.tick !== tick ||
      reaction.kind !== 'HIT' ||
      reaction.source !== 'projectile' ||
      airborne ||
      action.kind !== 'LOCOMOTION'
    )
      return;
    // Keep the struck side in the body's frame, even if the player turns.
    const n = local(this.last?.face ?? facing, shot.x, shot.z);
    this.round = { tick, side: -n.x, front: -n.y };
  }

  footfall(tick: number) {
    this.stepTick = tick;
  }

  step(world: World): Drawing {
    const { fighter: f, tick } = world;
    if (this.owner === f && tick === this.tick && this.last) return this.last;
    const was = this.owner === f && tick === this.tick + 1 ? this.last?.pose : undefined;
    const h = this.body.advance(world, was);
    const last = h.fresh ? undefined : was;
    if (!last) {
      this.rightBound = false;
      this.key = undefined;
      this.takeoff = undefined;
      this.landing = undefined;
      this.steps.reset();
      this.twist = new Swivel();
      this.resistance = new Pressure();
    }
    const { action, reaction } = f;
    if (this.round?.tick !== reaction?.tick) this.round = undefined;
    // The last projectile contact survives long after the recoil has ended.
    const recoiling = this.round && tick - this.round.tick < 16;
    if (last && this.takeoff && !f.airborne)
      this.landing = {
        tick,
        from: last,
        plunge: f.recoveringLanding && f.interruptedPlungeAt !== tick,
      };
    if (
      f.airborne ||
      action.kind !== 'LOCOMOTION' ||
      (this.landing && tick - this.landing.tick >= 16)
    )
      this.landing = undefined;
    if (!f.airborne) this.takeoff = undefined;
    const pace = gait(world, h);
    const fallen = f.hp <= 0;
    const stance =
      !fallen && !f.airborne && (action.kind === 'LOCOMOTION' || action.kind === 'GUARD');
    const state = fallen
      ? 'fall'
      : stance
        ? (pace ?? (action.kind === 'GUARD' ? 'brace' : world.locked ? 'lock' : 'rest'))
        : f.airborne && action.kind !== 'ATTACK'
          ? 'air'
          : action.kind + f.started;
    if (!this.key || this.key.state !== state) {
      const from = last ? blend(last, last, 0) : study('guard');
      const previous = this.key?.state;
      if (last && previous === 'brace' && pace && action.kind === 'LOCOMOTION')
        unloadGuard(from, f);
      // Pressure reapplies the current parry sample after the lock blend.
      if (
        last &&
        previous === 'brace' &&
        state === 'lock' &&
        world.field?.layout.stageId === 1 &&
        world.locked === world.field.eclipse &&
        f.lastDefense === 'ENEMY_PARRIED' &&
        f.lastDefenseSource === 'charge'
      )
        unloadParry(from, f);
      if (last) rebase(from, h.spin);
      const braking =
        !this.landing && (previous === 'jog' || previous === 'sprint' || previous === 'guard');
      const plant = state === 'brace' && braking && !!this.round && tick - this.round.tick < 16;
      // Keep the chosen endpoint for this entire stationary guard,
      // including the ticks after the opening transfer has finished.
      const compact =
        state === 'brace' &&
        previous === 'rest' &&
        !world.locked &&
        !this.round &&
        !!this.opening?.receiving(from);
      const plungeStop =
        state === 'rest' &&
        previous === 'jog' &&
        this.landing?.plunge === true &&
        !f.recoveringLanding &&
        !from.feet[0].clearance &&
        from.feet[1].clearance > 0 &&
        from.feet[1].y < -0.1 &&
        !h.bias;
      const plungePush =
        this.key?.plungeStop === true &&
        action.kind === 'DODGE' &&
        !action.isStep &&
        !world.locked &&
        Math.cos(action.angle - h.face) > 0.99 &&
        from.feet.every((b) => !b.clearance) &&
        from.feet[1].y < -0.2;
      this.key = {
        finishShot:
          state === 'lock' && this.key?.sprintShot && !recoiling && !h.bias
            ? this.steps.finishShot(from, tick - this.key.tick)
            : undefined,
        shotPush:
          state === 'jog' &&
          world.locked &&
          this.key?.finishShot &&
          !recoiling &&
          !from.feet[0].clearance &&
          !from.feet[1].clearance &&
          h.direction.y < -0.98
            ? shotPush()
            : undefined,
        forwardJump:
          state === 'air' &&
          previous === 'jog' &&
          !world.locked &&
          h.distance > 0 &&
          h.direction.y < -0.999,
        sprintShot: previous === 'sprint' && action.kind === 'RELEASE_RANGED' && !f.airborne,
        plungeStop,
        plungePush,
        state,
        tick: last ? tick : tick - 40,
        from,
        braking,
        plant,
        compact,
      };
      if (previous === 'rest' && state === 'jog' && !this.landing && !world.locked) {
        this.opening = SideStep.begin(from, h);
        if (this.opening) this.steps.reset();
      } else if (
        !(previous === 'jog' && state === 'rest') &&
        !(previous === 'rest' && state === 'brace')
      ) {
        this.opening = undefined;
      }
      if (!stance) this.steps.reset();
      if (
        state === 'jog' &&
        (previous === 'lock' || previous === 'brace') &&
        world.locked &&
        !this.landing &&
        (!this.round || tick - this.round.tick >= 16)
      )
        this.key.push = lockedPush(from, h);
      this.steps.forward =
        (previous === 'sprint' && state === 'jog') ||
        (previous?.startsWith('DODGE') && state === 'sprint')
          ? new ForwardTransfer()
          : undefined;
    }
    // A click in midair changes the upper-body key, never the jump clock.
    if (f.airborne) this.takeoff ??= this.key;
    const air =
      this.takeoff &&
      flight(this.takeoff.from, world, tick - this.takeoff.tick, this.key.forwardJump);
    const from = this.key.from,
      time = tick - this.key.tick;
    let p = fallen
      ? kneel(from, tick - f.fallenAt)
      : action.kind === 'GUARD_BREAK'
        ? stagger(from, f.age)
        : air
          ? action.kind === 'ATTACK'
            ? plunge(from, world, air)
            : air
          : action.kind === 'ATTACK'
            ? cut(from, f)
            : action.kind === 'RELEASE_RANGED' || action.kind === 'RELEASE_MELEE'
              ? release(from, f)
              : action.kind === 'DODGE'
                ? bound(from, world, h)
                : this.steps.pose(
                    world,
                    h,
                    pace,
                    from,
                    time,
                    tick === this.stepTick,
                    this.key.braking,
                    this.key.plant,
                    this.key.compact,
                    this.landing || this.round ? undefined : last,
                  );
    // Releasing the movement key at touchdown starts a new gait but
    // must not discard the landing boot or restart the compression.
    if (this.landing) land(p, this.landing.from, world, tick - this.landing.tick);
    if (this.key.sprintShot) this.steps.brakeShot(from, p, time + 1);
    if (this.key.finishShot && (recoiling || h.bias || !this.key.finishShot(p, time + 1)))
      this.key.finishShot = undefined;
    if (
      this.key.shotPush &&
      (!last || !world.locked || recoiling || !this.key.shotPush(p, last, h))
    )
      this.key.shotPush = undefined;
    if (this.key.plungeStop) catchPlunge(p, from, time + 1);
    if (this.key.plungePush && last) pushFromPlunge(p, last, h, time);
    const planned =
      last && !world.locked && !this.landing && !this.round
        ? this.opening?.apply(p, last, from, h, state, time + 1)
        : undefined;
    if (planned) p = planned.pose;
    else this.opening = undefined;
    const transfer =
      this.rightBound &&
      state === 'jog' &&
      !world.locked &&
      !this.round &&
      !this.landing &&
      rightBoundExit(p, from, h, time + 1);
    this.rightBound =
      transfer ||
      (action.kind === 'DODGE' &&
        !action.isStep &&
        !world.locked &&
        f.age + 1 === action.duration &&
        Math.sin(action.angle - h.face) > 1 - 1e-10 &&
        p.feet[1].clearance === 0);
    if (
      last &&
      !transfer &&
      (!planned || planned.carry) &&
      (stance ||
        (action.kind === 'DODGE' &&
          (f.age < (this.key.plungePush ? 1 : 2) || f.age >= action.duration * 0.77)))
    ) {
      const crossing = world.locked ? this.key.push?.(p, last, h) : undefined;
      if (crossing === undefined) this.key.push = undefined;
      this.steps.support(p, last, h, crossing);
    }
    if (!fallen) {
      groundFeet(world, p, h.face);
      this.resistance.apply(p, f, h.face, world.barrage.beams, this.key.tick, this.round);
      reignite(p, f);
      receiveStrike(p, world);
      settle(p);
      if (f.strike && f.strike.tick >= f.started && f.now - f.strike.tick < 4) {
        fit(p);
      }
      meet(p, world, h.face, this.key.ranges);
      if (action.kind === 'ATTACK' && action.aerial && f.now < action.activeAt) {
        const ranges = (this.key.ranges ??= new Map());
        for (const enemy of world.enemies)
          ranges.set(enemy, Math.hypot(enemy.x - world.x, enemy.z - world.z));
      }
      clearGround(p, world, h.face);
    }
    const result = fit(p, this.twist);
    if (fallen) drop(result.frames, p, tick - f.fallenAt);
    this.owner = f;
    this.tick = tick;
    this.last = { ...result, pose: p, face: h.face, cooling: cooling(p, world, h.face) };
    return this.last;
  }
}
