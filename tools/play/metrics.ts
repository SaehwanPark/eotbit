import type { GameEvent } from '../../src/simulation/worldRuntime';

export function combatMetrics(events: readonly GameEvent[]) {
  let ranged = 0,
    melee = 0,
    hits = 0,
    damage = 0,
    weak = 0,
    dealt = 0,
    chains = 0,
    releases = 0,
    perfect = 0,
    absorbs = 0,
    wins = 0;
  for (const e of events) {
    if ('source' in e && e.damage > 0) {
      hits++;
      damage += e.damage;
    }
    if ('weak' in e) {
      dealt += e.damage;
      if (e.weak) weak += e.damage;
    }
    if (e.type === 'SLASH') melee++;
    if (e.type === 'FIRE_HOMING_BARRAGE') ranged++;
    if (e.type === 'BOSS_CHAIN') chains++;
    if (e.type === 'SLASH' || e.type === 'FIRE_HOMING_BARRAGE') releases++;
    if (e.type === 'PERFECT_BEAM' || e.type === 'PERFECT_ABSORB') perfect++;
    if (e.type === 'ABSORB' || e.type === 'ABSORB_BEAM' || e.type === 'AURA_ABSORB') absorbs++;
    if (e.type === 'BOSS_DEFEATED') wins++;
  }
  return {
    ranged,
    melee,
    hits,
    damage: Math.round(damage),
    weak: Math.round((100 * weak) / Math.max(1, dealt)),
    chains,
    releases,
    perfect,
    absorbs,
    wins,
  };
}
