import { type Controls, control } from './controls';
import { FIXED_DT } from './fixedLoop';

export const ROOM_RADIUS = 13;
export const MOVE_SPEED = 5;
export const START_Z = 5;

export type GameEvent = { type: 'MOVE_START' | 'MOVE_STOP'; tick: number };

export class World {
  tick = 0;
  x = 0;
  z = START_Z;
  yaw = 0;
  pitch = 0.49;
  facing = 0;
  moving = false;
  stride = 0;

  constructor(
    readonly seed: number,
    readonly emit: (event: GameEvent) => void,
  ) {}

  advance(input: Controls) {
    this.tick++;
    this.yaw += input.lookX * 0.004;
    this.pitch = Math.max(0.28, Math.min(0.95, this.pitch + input.lookY * 0.003));
    const horizontal =
      Number(!!(input.held & control.right)) - Number(!!(input.held & control.left));
    const forward =
      Number(!!(input.held & control.forward)) - Number(!!(input.held & control.back));
    const moving = horizontal !== 0 || forward !== 0;
    if (moving !== this.moving) {
      this.moving = moving;
      this.emit({ type: moving ? 'MOVE_START' : 'MOVE_STOP', tick: this.tick });
    }
    if (moving) {
      this.facing = this.yaw + Math.atan2(horizontal, forward);
      const distance = MOVE_SPEED * FIXED_DT;
      this.x += Math.sin(this.facing) * distance;
      this.z -= Math.cos(this.facing) * distance;
      const radius = Math.hypot(this.x, this.z);
      if (radius > ROOM_RADIUS) {
        this.x *= ROOM_RADIUS / radius;
        this.z *= ROOM_RADIUS / radius;
      }
      this.stride += distance;
    }
    input.endTick();
  }
}
