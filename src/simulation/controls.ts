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
  jump: 1 << 21,
  modifier: 1 << 22,
} as const;

export type Control = (typeof control)[keyof typeof control];
const horizontalKeys = control.left | control.right;
const forwardKeys = control.forward | control.back;
const directions = horizontalKeys | forwardKeys;

export class Controls {
  doubleTap = true;
  autoHeal = true;
  private taps = new Map<number, number>();
  private sprintKey = 0;

  stickX = 0;
  stickForward = 0;
  padHeld = 0;
  get horizontal() {
    if (!(this.held & horizontalKeys)) return this.stickX;
    return Number(!!(this.held & control.right)) - Number(!!(this.held & control.left));
  }
  get forward() {
    if (!(this.held & forwardKeys)) return this.stickForward;
    return Number(!!(this.held & control.forward)) - Number(!!(this.held & control.back));
  }

  movement(tick: number) {
    // 둘을 함께 누른 축은 더블탭과 Ctrl 조합에서도 제외한다. V 단독의 전방 대시는 남긴다.
    const blocked =
      ((this.held & horizontalKeys) === horizontalKeys ? horizontalKeys : 0) |
      ((this.held & forwardKeys) === forwardKeys ? forwardKeys : 0);
    const active = this.held & directions & ~blocked;
    if (blocked && !this.horizontal && !this.forward) this.pressed &= ~control.dodge;
    if (this.cancelled || !this.doubleTap) this.taps.clear();
    if (!(this.held & this.sprintKey)) this.sprintKey = 0;
    const ctrl = !!(this.held & control.modifier);
    for (const key of [control.forward, control.back, control.left, control.right]) {
      if (blocked & key) {
        this.taps.delete(key);
        continue;
      }
      if (!(this.pressed & key)) continue;
      const last = this.taps.get(key) ?? -Infinity;
      if (ctrl || (this.doubleTap && tick - last <= 0.22 * 60)) {
        this.pressed |= control.dodge;
        this.sprintKey = key;
        this.taps.delete(key);
      } else if (this.doubleTap) this.taps.set(key, tick);
    }
    if (this.pressed & control.modifier && active) {
      this.pressed |= control.dodge;
      this.sprintKey = active;
    }
    return this.held | this.padHeld | (active & this.sprintKey ? control.dodge : 0);
  }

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
    this.stickX = this.stickForward = this.padHeld = 0;
  }

  clear() {
    this.sprintKey = 0;
    this.held = 0;
    this.endTick();
    this.cancelled = true;
  }
}
