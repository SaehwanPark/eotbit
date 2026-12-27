import { riftZone } from '../domain/world/rift';
import type { World } from './worldRuntime';
import { HZ } from './fixedLoop';

import { jumpHeight, flightTicks, airControl } from '../domain/world/crossings';
export const landingTolerance = 0.12;
const gravity = (8 * jumpHeight) / flightTicks ** 2;

export class Flight {
  dashTick = -Infinity;
  private dashAngle = 0;

  // 착지하면 충전되고, 내려치기처럼 잠시 입력이 막혀도 잔량은 유지된다.
  canDash(world: World) {
    return (
      (world.field?.layout.stageId === 6 || (!!world.field?.rift && riftZone(world) === 'ruins')) &&
      this.dashTick === -Infinity
    );
  }

  dashState(world: World): 'unavailable' | 'blocked' | 'ready' {
    if (!this.canDash(world)) return 'unavailable';
    if (!world.fighter.airborne || world.fighter.action.kind !== 'LOCOMOTION') return 'blocked';
    return 'ready';
  }

  dash(world: World, angle: number) {
    if (this.dashState(world) !== 'ready') return;
    this.dashAngle = angle;
    this.dashTick = world.tick;
    this.leftAt = -Infinity;
  }

  private peak = -Infinity;
  drop(y: number) {
    return Math.max(0, this.peak - y);
  }
  private velocity = 0;
  private leftAt = -Infinity;
  private takeoffX = 0;
  private takeoffZ = 0;
  floor = 0;
  get rising() {
    return this.velocity > 0;
  }

  get verticalStep() {
    return this.velocity;
  }

  available(world: World) {
    return !world.fighter.airborne || world.tick - this.leftAt <= 0.12 * HZ;
  }

  launch(angle: number, moving: boolean, boost = 1) {
    this.peak = -Infinity;
    this.velocity = gravity * flightTicks * 0.5 * boost;
    this.leftAt = -Infinity;
    this.takeoffX = moving ? Math.sin(angle) : 0;
    this.takeoffZ = moving ? -Math.cos(angle) : 0;
  }

  steer(world: World, angle: number, moving: boolean) {
    // 여섯 번의 충돌 검사에 3m를 나눠 쓴다. 수직 속도와 전투 행동은 바꾸지 않는다.
    if (world.tick - this.dashTick < 6) {
      world.x += Math.sin(this.dashAngle) * 0.5;
      world.z -= Math.cos(this.dashAngle) * 0.5;
      return;
    }
    const step = world.tuning.walkSpeed / HZ;
    world.x +=
      step * (this.takeoffX * (1 - airControl) + (moving ? Math.sin(angle) * airControl : 0));
    world.z +=
      step * (this.takeoffZ * (1 - airControl) - (moving ? Math.cos(angle) * airControl : 0));
  }

  advance(world: World, floor: number, lostSupport = false, ceiling = Infinity) {
    const { fighter, tick } = world;
    this.floor = floor;
    if (!fighter.airborne) {
      if (floor >= world.ground - 0.25) {
        world.ground = floor;
        return;
      }
      this.leftAt =
        !lostSupport && (fighter.action.kind === 'LOCOMOTION' || fighter.action.kind === 'GUARD')
          ? tick
          : -Infinity;
      if (fighter.action.kind === 'GUARD') fighter.action = { kind: 'LOCOMOTION' };
      this.peak = world.ground;
      this.velocity = this.takeoffX = this.takeoffZ = 0;
      fighter.airborne = true;
    }
    this.peak = Math.max(this.peak, world.ground);
    const y = world.ground + this.velocity - gravity / 2;
    this.velocity -= gravity;
    if (y > ceiling) {
      world.ground = ceiling;
      this.velocity = 0;
      return;
    }
    if (this.velocity <= 0 && floor >= y - 1e-7 && floor <= world.ground + landingTolerance) {
      world.ground = floor;
      this.dashTick = -Infinity;
      fighter.land('ground');
    } else world.ground = y;
  }
}
