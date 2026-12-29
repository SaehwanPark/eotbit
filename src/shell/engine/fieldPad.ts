import { control, type Controls } from '../../simulation/controls';

const buttons = [
  [1, control.dodge],
  [2, control.switch],
  [4, control.guard],
  [5, control.attack],
  [6, control.ranged],
  [7, control.melee],
  [11, control.lock],
] as const;

// 한 틱마다 키보드와 별도로 읽는다. 놓거나 분리한 버튼이 다음 틱에 남지 않는다.
export function fieldPad(input: Controls) {
  let previous = 0;
  let blocked = 0;
  let centerMove = false;
  let centerLook = false;
  return (pad: Pick<Gamepad, 'axes' | 'buttons'> | null | undefined) => {
    if (!pad) {
      previous = blocked = 0;
      centerMove = centerLook = false;
      return;
    }
    let mask = 0;
    for (const [index, flag] of buttons) if (pad.buttons[index]?.pressed) mask |= flag;
    const [x = 0, y = 0, lookX = 0, lookY = 0] = pad.axes;
    const moving = Math.hypot(x, y) > 0.25;
    const looking = Math.hypot(lookX, lookY) > 0.2;
    // 메뉴를 닫거나 시점을 다시 잠글 때 이미 누른 입력은 한 번 놓아야 한다.
    if (input.cancelled) {
      blocked = mask;
      centerMove = moving;
      centerLook = looking;
    }
    blocked &= mask;
    centerMove &&= moving;
    centerLook &&= looking;
    input.padHeld = mask & ~blocked;
    input.pressed |= input.padHeld & ~previous & ~input.held;
    previous = mask;
    if (moving && !centerMove) {
      input.stickX = x;
      input.stickForward = -y;
    }
    if (looking && !centerLook) {
      input.lookX += lookX * 10;
      input.lookY += lookY * 10;
    }
  };
}
