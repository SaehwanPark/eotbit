export const control = {
  forward: 1 << 0,
  back: 1 << 1,
  left: 1 << 2,
  right: 1 << 3,
  lock: 1 << 4,
  switch: 1 << 5,
  dodge: 1 << 6,
  guard: 1 << 7,
  ranged: 1 << 8,
  melee: 1 << 9,
  attack: 1 << 10,
  restart: 1 << 11,
  cycle: 1 << 12,
  turnLeft: 1 << 13,
  turnRight: 1 << 14,
  interact: 1 << 15,
  confirm: 1 << 16,
  close: 1 << 17,
  heal: 1 << 18,
  up: 1 << 19,
  down: 1 << 20,
} as const;

export type Control = (typeof control)[keyof typeof control];

export class Controls {
  held = 0;
  cancelled = false;
  pressed = 0;
  lookX = 0;
  lookY = 0;

  set(button: Control, down: boolean) {
    if (down) {
      if (!(this.held & button)) this.pressed |= button;
      this.held |= button;
    } else {
      this.held &= ~button;
    }
  }

  endTick() {
    this.cancelled = false;
    this.pressed = 0;
    this.lookX = 0;
    this.lookY = 0;
  }

  clear() {
    this.held = 0;
    this.endTick();
    this.cancelled = true;
  }
}
