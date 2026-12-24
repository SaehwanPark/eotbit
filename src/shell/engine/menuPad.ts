import { control, type Controls } from '../../simulation/controls';

// 메뉴를 넘긴 버튼은 손을 뗀 뒤에만 다음 화면의 입력으로 인정한다.
export function pollMenuPad(input: Controls) {
  let previous = 0;
  return (active: boolean) => {
    if (!active) {
      previous = 0;
      return;
    }
    const pad = navigator.getGamepads?.().find((p) => p?.mapping === 'standard');
    if (!pad) {
      previous = 0;
      return;
    }
    let mask = 0;
    const pressed = (n: number) => pad.buttons[n]?.pressed;
    if (pressed(12) || (pad.axes[1] ?? 0) < -0.6) mask |= control.up;
    if (pressed(13) || (pad.axes[1] ?? 0) > 0.6) mask |= control.down;
    if (pressed(14)) mask |= control.turnLeft;
    if (pressed(15)) mask |= control.turnRight;
    if (pressed(0)) mask |= control.confirm;
    if (pressed(1)) mask |= control.close;
    if (pressed(2)) mask |= control.ranged;
    input.pressed |= mask & ~previous;
    previous = mask;
  };
}
