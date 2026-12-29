// Runs in the document, both for the built-in field replay and page.evaluate.
type Action =
  | { kind: 'key'; code: string; down: boolean }
  | { kind: 'button'; button: string; down: boolean }
  | { kind: 'pointer'; x: number; y: number };
export type Replay = { ticks: number; input: Action[] }[];

export function installPlayback({ steps, repeat }: { steps: Replay; repeat: boolean }) {
  const metrics = window.__EOTBIT_SAMPLE__;
  const canvas = document.querySelector('canvas');
  if (!metrics || !canvas) throw new Error('측정 세션이 없습니다.');
  let cursor = 0,
    left = 0,
    x = 640,
    y = 360;
  metrics.beforeStep = () => {
    if (left === 0) {
      if (cursor === steps.length) {
        if (!repeat) return;
        cursor = 0;
      }
      const step = steps[cursor++]!;
      left = step.ticks;
      for (const input of step.input) {
        if (input.kind === 'key') {
          window.dispatchEvent(
            new KeyboardEvent(input.down ? 'keydown' : 'keyup', { code: input.code }),
          );
        } else if (input.kind === 'button') {
          canvas.dispatchEvent(
            new MouseEvent(input.down ? 'mousedown' : 'mouseup', {
              bubbles: true,
              button: input.button === 'left' ? 0 : input.button === 'middle' ? 1 : 2,
            }),
          );
        } else {
          canvas.dispatchEvent(
            new MouseEvent('mousemove', { movementX: input.x - x, movementY: input.y - y }),
          );
          x = input.x;
          y = input.y;
        }
      }
    }
    left--;
  };
}
