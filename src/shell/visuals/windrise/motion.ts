import type { World } from '../../../simulation/worldRuntime';
import { Heading, rebase } from './heading';
import { blend, study, type Pose } from './pose';
import { Locomotion, bound, gait } from './locomotion';
import { Pressure, reignite } from './brace';
import { Mantle } from './mantle';
import { Swivel } from './arms';
import { fit } from './fit';

type Key = { state: string; tick: number; from: Pose };
type Drawing = ReturnType<typeof fit> & { pose: Pose; face: number };

export class WindMotion {
  private readonly body = new Heading();
  private readonly steps = new Locomotion();
  private cloth = new Mantle();
  private twist = new Swivel();
  private resistance = new Pressure();
  private owner: World['fighter'] | undefined;
  private last: Drawing | undefined;
  private key: Key | undefined;
  private tick = -Infinity;

  step(world: World): Drawing {
    const { fighter: f, tick } = world;
    if (this.owner === f && tick === this.tick && this.last) return this.last;
    const was = this.owner === f && tick === this.tick + 1 ? this.last?.pose : undefined;
    const h = this.body.advance(world, was);
    const last = h.fresh ? undefined : was;
    if (!last) {
      this.key = undefined;
      this.steps.reset();
      this.cloth = new Mantle();
      this.twist = new Swivel();
      this.resistance = new Pressure();
    }
    const { action } = f;
    const pace = gait(world, h);
    const stance = action.kind === 'LOCOMOTION' || action.kind === 'GUARD';
    const state = stance
      ? (pace ?? (action.kind === 'GUARD' ? 'brace' : world.locked ? 'lock' : 'rest'))
      : action.kind + f.started;
    if (!this.key || this.key.state !== state) {
      const from = last ? blend(last, last, 0) : study('guard');
      if (last) rebase(from, h.spin);
      this.key = { state, tick: last ? tick : tick - 40, from };
      if (!stance) this.steps.reset();
    }
    const from = this.key.from,
      time = tick - this.key.tick;
    const p =
      action.kind === 'DODGE' ? bound(from, world, h) : this.steps.pose(world, h, pace, from, time);
    if (last && (stance || (action.kind === 'DODGE' && f.age >= action.duration * 0.77)))
      this.steps.support(p, last, h);
    this.resistance.apply(p, f, h.face);
    reignite(p, f);
    const result = fit(p, this.twist);
    this.cloth.advance(result.frames, tick, h.face, h.step);
    this.owner = f;
    this.tick = tick;
    this.last = { ...result, pose: p, face: h.face };
    return this.last;
  }
}
