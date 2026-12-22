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
      player: {
        x: world.x,
        z: world.z,
        facing: world.facing,
        moving: world.moving,
        locked: world.locked?.id ?? null,
        sprinting: world.fighter.sprinting,
        action: world.fighter.snapshot(),
        rhythmReady: world.fighter.rhythmReady,
        polarity: world.fighter.polarity,
        stamina: world.fighter.stamina,
        hp: world.fighter.hp,
        gauge: world.fighter.gauge,
        aura: world.tick < world.fighter.auraUntil,
      },
      progression: {
        combo: world.rewards.combo,
        resonance: world.rewards.resonance,
        heals: world.rewards.heals,
      },
      homing: world.releases.shots.count,
      enemies: world.enemies.map(({ id, x, z, polarity, hp, poise, groggyUntil }) => ({
        id,
        x,
        z,
        polarity,
        hp,
        poise,
        groggyUntil,
      })),
      hazards: {
        shots: world.barrage.shots.count,
        beams: world.barrage.beams
          .filter((beam) => beam.active)
          .map((beam) => ({
            color: beam.color,
            active: world.tick >= beam.firesAt,
            blocked: beam.blocked,
          })),
        charge: world.pattern.charge,
      },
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
