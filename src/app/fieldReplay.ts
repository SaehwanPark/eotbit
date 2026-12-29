import type { GameEvent, World } from '../simulation/worldRuntime';
import { installPlayback, type Replay } from './playback';

export type Frame = [
  tick: number,
  raf: number,
  entered: number,
  stepped: number,
  returned: number,
  draws: number,
];
export type Recording = { rows: Frame[]; events: GameEvent[]; done: boolean; interrupted: boolean };

// The server verifies the fixed route before sending it. Only this dev entry owns the input.
// Manual sessions, chapter profiles and the pre-existing P0 segment keep their own controls.
export async function fieldReplay(
  sample: NonNullable<Window['__EOTBIT_SAMPLE__']>,
  world: World,
  events: GameEvent[],
  hold: boolean,
) {
  const response = await fetch('/__eotbit__/p0.json');
  if (!response.ok) throw Error('고정 재생 입력을 불러오지 못했습니다.');
  const { seed, steps }: { seed: number; steps: Replay } = await response.json();
  if (world.seed !== seed || world.tick !== 0 || world.field?.layout.stageId !== 1)
    throw Error('새 바람마루에서 재생해야 합니다.');
  installPlayback({ steps, repeat: false });
  const end = steps.reduce((n, item) => n + item.ticks, 0);
  const result: Recording = { rows: [], events, done: false, interrupted: false };
  sample.recording = result;
  const canvas = document.querySelector('canvas')!;
  const gl = canvas.getContext('webgl2')!;
  sample.returned = (raf, entered, stepped, returned, draws) => {
    if (sample.waiting || result.done) return;
    if (
      document.hidden ||
      !document.hasFocus() ||
      gl.isContextLost() ||
      gl.drawingBufferWidth !== 1920 ||
      gl.drawingBufferHeight !== 1080 ||
      devicePixelRatio !== 1 ||
      canvas.dataset['quality'] !== 'high'
    )
      result.interrupted = true;
    result.rows.push([world.tick, raf, entered, stepped, returned, draws]);
    if (world.tick >= end) {
      result.done = true;
      sample.waiting = true;
    }
  };
  sample.waiting = hold;
}
