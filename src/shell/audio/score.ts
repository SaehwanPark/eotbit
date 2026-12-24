import { sunsetSilence } from '../../domain/progression/story';
import type { GameEvent, World } from '../../simulation/worldRuntime';

export type Track = 'ridge' | 'duel' | 'victory' | 'wind';
export const cueLevel = 0.23;

export class Score {
  private celebrating = false;
  private duckUntil = 0;

  cue(event: GameEvent) {
    switch (event.type) {
      case 'CHARGE_WARNING':
      case 'ENEMY_PARRIED':
        this.duckUntil = event.tick + 36;
        break;
      case 'BOSS_DEFEATED':
        this.celebrating = true;
        break;
      case 'BOSS_START':
      case 'RESTART':
        this.celebrating = false;
        this.duckUntil = 0;
        break;
    }
  }

  finishVictory() {
    this.celebrating = false;
  }

  mix(world: World) {
    const { tick, field, campaign } = world;
    if (!field || !campaign || world.fighter.hp <= 0) return null;
    const level = tick < this.duckUntil ? cueLevel : 1;
    if (campaign.sunsetAt !== null) {
      const quiet = tick - campaign.sunsetAt >= sunsetSilence;
      return !quiet && this.celebrating ? ({ track: 'victory', level: 1 } as const) : null;
    }
    if (campaign.finaleAt !== null && !this.celebrating)
      return { track: 'wind', level: 1 } as const;
    if (this.celebrating) return { track: 'victory', level } as const;
    if (campaign.data.ending) return { track: 'wind', level: 1 } as const;
    if (field.boss) return { track: 'duel', level } as const;
    const shrine = campaign.menu || campaign.nearby(world);
    return { track: 'ridge', level: shrine ? Math.min(0.28, level) : level } as const;
  }
}
