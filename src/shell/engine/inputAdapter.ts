import { control, type Control, type Controls } from '../../simulation/controls';

const keys = new Map<string, Control>([
  ['KeyW', control.forward],
  ['KeyS', control.back],
  ['KeyA', control.left],
  ['KeyD', control.right],
]);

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
