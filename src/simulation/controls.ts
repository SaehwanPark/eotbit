export const control = {
  forward: 1 << 0,
  back: 1 << 1,
  left: 1 << 2,
  right: 1 << 3,
} as const;

export type Control = (typeof control)[keyof typeof control];

export class Controls {
  held = 0;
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
    this.pressed = 0;
    this.lookX = 0;
    this.lookY = 0;
  }

  clear() {
    this.held = 0;
    this.endTick();
  }
}
