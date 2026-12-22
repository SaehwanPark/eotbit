import type { GameEvent, World } from '../simulation/worldRuntime';

export function exposeSession(
  world: World,
  events: GameEvent[],
  step: () => void,
  render: () => void,
) {
  function observe() {
    return {
      seed: world.seed,
      tick: world.tick,
      player: { x: world.x, z: world.z, facing: world.facing, moving: world.moving },
      camera: { yaw: world.yaw, pitch: world.pitch },
      events,
    };
  }
  const session = {
    observe,
    advance(ticks: number) {
      if (!Number.isInteger(ticks) || ticks < 1 || ticks > 3600)
        throw new RangeError('허용 범위는 1~3600틱입니다.');
      for (let i = 0; i < ticks; i++) step();
      render();
      return observe();
    },
  };
  Object.defineProperty(window, '__EOTBIT_PLAY__', { value: session });
  return session;
}

declare global {
  interface Window {
    __EOTBIT_PLAY__?: ReturnType<typeof exposeSession>;
  }
}
