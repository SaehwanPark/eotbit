// 시뮬레이션 이벤트와 브라우저 기록에서 같은 필드를 사용한다.
export function combatMetrics<
  T extends {
    type: string;
    source?: string | undefined;
    weak?: boolean | undefined;
    damage?: number | undefined;
  },
>(events: readonly T[]) {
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
    if (e.source && e.damage && e.damage > 0) {
      hits++;
      damage += e.damage;
    }
    if (e.weak !== undefined && e.damage !== undefined) {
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
