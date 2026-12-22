import { control, type Control, type Controls } from '../../simulation/controls';

const keys = new Map<string, Control>([
  ['KeyW', control.forward],
  ['KeyS', control.back],
  ['KeyA', control.left],
  ['KeyD', control.right],
  ['Tab', control.lock],
  ['ShiftLeft', control.switch],
  ['Space', control.dodge],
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

export function connectInput(canvas: HTMLCanvasElement, input: Controls) {
  const abort = new AbortController();
  const options = { signal: abort.signal };

  function keyboard(event: KeyboardEvent) {
    const button = keys.get(event.code);
    if (!button) return;
    if (event.type === 'keydown' && (event.metaKey || event.ctrlKey || event.altKey)) return;
    event.preventDefault();
    if (!event.repeat) input.set(button, event.type === 'keydown');
  }

  window.addEventListener('keydown', keyboard, options);
  window.addEventListener('keyup', keyboard, options);
  function mouse(event: MouseEvent) {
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
      input.lookX += event.movementX;
      input.lookY += event.movementY;
    },
    options,
  );
  return () => abort.abort();
}
