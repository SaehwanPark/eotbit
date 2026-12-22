import '../shell/ui/game.css';
import { connectInput } from '../shell/engine/inputAdapter';
import { createView } from '../shell/engine/renderer';
import { Controls } from '../simulation/controls';
import { createFixedLoop } from '../simulation/fixedLoop';
import { World, type GameEvent } from '../simulation/worldRuntime';

const canvas = document.querySelector('canvas');
if (!canvas) throw new Error('게임 화면을 찾지 못했습니다.');

const params = new URLSearchParams(location.search);
const manual = import.meta.env.DEV && params.has('playtest');
const seed = manual ? Number(params.get('seed')) >>> 0 : 2026;
const input = new Controls();
const events: GameEvent[] = [];
const world = new World(seed, (event) => {
  if (manual) events.push(event);
});
const render = createView(canvas, world);
const step = () => world.advance(input);
connectInput(canvas, input);

if (manual) {
  const { exposeSession } = await import('./playtest');
  exposeSession(world, events, step, render);
} else {
  const advance = createFixedLoop(step);
  let last = performance.now();
  function frame(now: number) {
    advance((now - last) / 1000);
    last = now;
    render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
