import { offense } from '../domain/combat/constants';
import { emptyCombo, rewardKill, type KillCombo } from '../domain/progression/combo';
import type { Enemy } from './enemyRuntime';
import type { World } from './worldRuntime';

export class Rewards {
  combo: KillCombo = emptyCombo;
  resonance = 0;
  heals = 0;
  lastTriple = -Infinity;

  onDefeat(world: World, enemy: Enemy) {
    const reward = rewardKill(this.combo, enemy);
    this.combo = reward.combo;
    this.resonance += reward.resonance;
    world.campaign?.reward(world, enemy.polarity, reward.crystalDropBoosted);
    world.fighter.gauge = Math.min(offense.fullGauge, world.fighter.gauge + reward.gaugeGain);
    if (reward.type === 'COMBO_3_COMPLETED') {
      const f = world.fighter;
      if (f.build.cores[f.polarity] === 'gold')
        f.hp = Math.min(f.stats.maxHp, f.hp + f.stats.maxHp * 0.05);
      this.lastTriple = world.tick;
      this.heals += reward.healGain;
    }
    world.emit({
      type: reward.type,
      tick: world.tick,
      polarity: enemy.polarity,
      resonance: reward.resonance,
      count: this.combo.count,
      heals: this.heals,
      crystalDropBoosted: reward.crystalDropBoosted,
    });
  }
}
