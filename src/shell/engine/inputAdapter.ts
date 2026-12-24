import { control, type Control, type Controls } from '../../simulation/controls';
import type { playFocus } from './playFocus';

const keys = new Map<string, Control>([
  ['KeyW', control.forward],
  ['KeyS', control.back],
  ['KeyA', control.left],
  ['KeyD', control.right],
  ['Tab', control.lock],
  ['ShiftLeft', control.switch],
  ['ShiftRight', control.switch],
  ['Space', control.jump],
  ['ControlLeft', control.modifier],
  ['ControlRight', control.modifier],
  ['KeyV', control.dodge],
  ['KeyR', control.restart],
  ['KeyE', control.ranged],
  ['KeyF', control.melee],
  ['KeyC', control.cycle],
  ['ArrowLeft', control.turnLeft],
  ['ArrowRight', control.turnRight],
  ['ArrowUp', control.up],
  ['ArrowDown', control.down],
  ['KeyQ', control.interact],
  ['KeyH', control.heal],
  ['Enter', control.confirm],
  ['Escape', control.close],
]);
const mouseButtons = [control.attack, control.lock, control.guard] as const;

function bindToggle(
  id: string,
  key: string,
  apply: (enabled: boolean) => void,
  options: AddEventListenerOptions,
) {
  const toggle = document.querySelector<HTMLInputElement>('#' + id);
  let enabled = true;
  try {
    enabled = localStorage.getItem(key) !== 'off';
  } catch {
    /* 세션 설정만 사용 */
  }
  apply(enabled);
  if (!toggle) return;
  toggle.checked = enabled;
  toggle.addEventListener(
    'change',
    () => {
      apply(toggle.checked);
      try {
        localStorage.setItem(key, toggle.checked ? 'on' : 'off');
      } catch {
        /* 세션 설정만 사용 */
      }
    },
    options,
  );
}

export function connectInput(
  canvas: HTMLCanvasElement,
  input: Controls,
  focus?: ReturnType<typeof playFocus>,
) {
  const abort = new AbortController();
  const options = { signal: abort.signal };

  bindToggle(
    'double-tap',
    'eotbit.doubleTap',
    (enabled) => {
      input.doubleTap = enabled;
    },
    options,
  );
  bindToggle(
    'auto-heal',
    'eotbit.autoHeal',
    (enabled) => {
      input.autoHeal = enabled;
    },
    options,
  );
  function keyboard(event: KeyboardEvent) {
    if (focus && !focus.active) return;
    const button = keys.get(event.code);
    if (!button) return;
    if (
      event.type === 'keydown' &&
      (event.metaKey ||
        (event.ctrlKey &&
          button !== control.modifier &&
          button !== control.jump &&
          button !== control.switch &&
          button > control.right) ||
        event.altKey)
    )
      return;
    event.preventDefault();
    if (!event.repeat) input.set(button, event.type === 'keydown');
  }

  window.addEventListener('keydown', keyboard, options);
  window.addEventListener('keyup', keyboard, options);
  function mouse(event: MouseEvent) {
    if (
      focus &&
      (!focus.mouse ||
        (event.type === 'mouseup' && !(input.held & (mouseButtons[event.button] ?? 0))))
    )
      return;
    const button = mouseButtons[event.button];
    if (!button) return;
    event.preventDefault();
    input.set(button, event.type === 'mousedown');
  }
  canvas.addEventListener('mousedown', mouse, options);
  window.addEventListener('mouseup', mouse, options);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault(), options);
  window.addEventListener('blur', () => input.clear(), options);
  document.addEventListener('visibilitychange', () => input.clear(), options);
  canvas.addEventListener(
    'mousemove',
    (event) => {
      if (focus && !focus.motion()) return;
      input.lookX += event.movementX;
      input.lookY += event.movementY;
    },
    options,
  );
  return () => abort.abort();
}
