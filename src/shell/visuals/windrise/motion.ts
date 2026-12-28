import type { World } from '../../../simulation/worldRuntime';
import { stagger, kneel, drop } from './collapse';
import { Heading, rebase } from './heading';
import { blend, study, type Pose } from './pose';
import { Locomotion, bound, gait } from './locomotion';
import { flight, plunge, land } from './air';
import { cut, release } from './strikes';
import { Pressure, reignite } from './brace';
import { Mantle } from './mantle';
import { Swivel } from './arms';
import { meet, clearGround, cooling } from './contact';
import { fit } from './fit';
import { groundFeet } from './footing';
import { settle } from './legs';

type Key = { state: string; tick: number; from: Pose };
type Drawing = ReturnType<typeof fit> & { pose: Pose; face: number; cooling: boolean };

export class WindMotion {
  private readonly body = new Heading();
  private readonly steps = new Locomotion();
  private cloth = new Mantle();
  private twist = new Swivel();
  private resistance = new Pressure();
  private owner: World['fighter'] | undefined;
  private last: Drawing | undefined;
  private key: Key | undefined;
  private flying = false;
  private landing: { tick: number; from: Pose } | undefined;
  private tick = -Infinity;
  private stepTick = -Infinity;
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
      this.key = undefined;
      this.flying = false;
      this.landing = undefined;
      this.steps.reset();
      this.cloth = new Mantle();
      this.twist = new Swivel();
      this.resistance = new Pressure();
    }
    const { action } = f;
    if (last && this.flying && !f.airborne) this.landing = { tick, from: last };
    if (f.airborne || action.kind !== 'LOCOMOTION') this.landing = undefined;
    this.flying = f.airborne;
    const pace = gait(world, h);
    const fallen = f.hp <= 0;
    const stance =
      !fallen && !this.flying && (action.kind === 'LOCOMOTION' || action.kind === 'GUARD');
    const state = fallen
      ? 'fall'
      : stance
        ? (pace ?? (action.kind === 'GUARD' ? 'brace' : world.locked ? 'lock' : 'rest'))
        : this.flying && action.kind !== 'ATTACK'
          ? 'air'
          : action.kind + f.started;
    if (!this.key || this.key.state !== state) {
      const from = last ? blend(last, last, 0) : study('guard');
      if (last) rebase(from, h.spin);
      this.key = { state, tick: last ? tick : tick - 40, from };
      if (!stance) this.steps.reset();
    }
    const from = this.key.from,
      time = tick - this.key.tick;
    const p = fallen
      ? kneel(from, tick - f.fallenAt)
      : action.kind === 'GUARD_BREAK'
        ? stagger(from, f.age)
        : this.flying
          ? action.kind === 'ATTACK'
            ? plunge(from, world)
            : flight(from, world, time)
          : action.kind === 'ATTACK'
            ? cut(from, f)
            : action.kind === 'RELEASE_RANGED' || action.kind === 'RELEASE_MELEE'
              ? release(from, f)
              : action.kind === 'DODGE'
                ? bound(from, world, h)
                : this.steps.pose(world, h, pace, from, time, tick === this.stepTick);
    // Releasing the movement key at touchdown starts a new gait but
    // must not discard the landing boot or restart the compression.
    if (this.landing && tick - this.landing.tick < 16)
      land(p, this.landing.from, world, tick - this.landing.tick);
    if (
      last &&
      (stance || (action.kind === 'DODGE' && (f.age < 2 || f.age >= action.duration * 0.77)))
    )
      this.steps.support(p, last, h);
    if (!fallen) {
      groundFeet(world, p, h.face);
      this.resistance.apply(p, f, h.face, world.barrage.beams);
      reignite(p, f);
      settle(p);
      if (f.strike && f.strike.tick >= f.started && f.now - f.strike.tick < 4) {
        fit(p);
      }
      meet(p, world, h.face);
      clearGround(p, world, h.face);
    }
    const result = fit(p, this.twist);
    if (fallen) drop(result.frames, p, tick - f.fallenAt);
    this.cloth.advance(result.frames, tick, h.face, h.step, p);
    this.owner = f;
    this.tick = tick;
    this.last = { ...result, pose: p, face: h.face, cooling: cooling(p, world, h.face) };
    return this.last;
  }
}
