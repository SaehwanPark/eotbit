import type { createLoading } from '../ui/loading';
import type { Controls } from '../../simulation/controls';

// 전투로 돌아가는 경로는 캔버스에서 새로 시작한 잠금 요청 하나뿐이다.
export function playFocus(
  canvas: HTMLCanvasElement,
  input: Controls,
  stopSound: () => void,
  loading: Pick<ReturnType<typeof createLoading>, 'entering' | 'ready'>,
) {
  const prompt = document.getElementById('resume')!;
  let state: 'paused' | 'requesting' | 'playing' | 'menu' | 'pausedMenu' = 'paused';
  let fresh = true;
  let discardMotion = false;
  const locked = () => document.pointerLockElement === canvas;
  function pause() {
    // A blur between the title click and the first menu render pauses the loop.
    // Leave the resume prompt reachable even if that frame never arrives.
    if (state === 'requesting' || state === 'playing' || state === 'menu') loading.ready();
    state = state === 'menu' || state === 'pausedMenu' ? 'pausedMenu' : 'paused';
    input.clear();
    stopSound();
    prompt.hidden = false;
    prompt.textContent = '클릭하여 계속';
    if (locked()) document.exitPointerLock();
  }
  function denied() {
    if (state !== 'requesting') return;
    pause();
    prompt.textContent = '시점 잠금 실패 · 잠시 후 클릭하여 다시 시도';
  }
  pause();
  window.addEventListener('blur', pause);
  window.addEventListener('keydown', (event) => {
    if (event.code === 'Escape' && state === 'playing') pause();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });
  document.addEventListener('pointerlockerror', denied);
  document.addEventListener('pointerlockchange', () => {
    if (!locked()) {
      if (state === 'playing') pause();
      return;
    }
    if (state !== 'requesting' || document.hidden || !document.hasFocus()) {
      pause();
      return;
    }
    input.clear();
    state = 'playing';
    prompt.hidden = true;
    fresh = discardMotion = true;
  });
  canvas.addEventListener('mousedown', (event) => {
    if (state === 'playing') return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (document.hidden) return;
    // 도움말을 닫자마자 Esc를 눌러도 전투로 돌아가지 않고 비석에서 나간다.
    if (state === 'pausedMenu') {
      input.clear();
      state = 'menu';
      prompt.hidden = true;
      fresh = true;
      return;
    }
    if (state !== 'paused') return;
    state = 'requesting';
    loading.entering();
    try {
      void canvas.requestPointerLock()?.catch(denied);
    } catch {
      denied();
    }
  });
  return {
    pause,
    enterMenu() {
      input.clear();
      state = 'menu';
      prompt.hidden = true;
      fresh = true;
      if (locked()) document.exitPointerLock();
    },
    get active() {
      return state === 'menu' || (state === 'playing' && locked());
    },
    get mouse() {
      return state === 'playing' && locked();
    },
    motion() {
      if (!this.mouse) return false;
      const valid = !discardMotion;
      discardMotion = false;
      return valid;
    },
    elapsed(delta: number) {
      if (!fresh) return delta;
      fresh = false;
      return 0;
    },
    menu(open: boolean) {
      if (open && state === 'playing') {
        input.clear();
        state = 'menu';
        document.exitPointerLock();
      } else if (!open && state === 'menu') {
        state = 'paused';
        pause();
      }
    },
  };
}
