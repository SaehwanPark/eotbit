import type { GameEvent, World } from '../../simulation/worldRuntime';

export type Track = 'ridge' | 'skirmish' | 'pillar' | 'umbra' | 'wind';
export const cueLevel = 0.23;
export class Score {
  private battleUntil = 0;
  private quietUntil = 0;
  private duckUntil = 0;
  private bossAt = -Infinity;

  cue(event: GameEvent) {
    switch (event.type) {
      case 'CHARGE_WARNING':
      case 'ENEMY_PARRIED':
        this.duckUntil = event.tick + 36;
        break;
      case 'BOSS_START':
        this.bossAt = event.tick;
        this.battleUntil = 0;
        break;
      case 'BOSS_DEFEATED':
        this.quietUntil = event.tick + 300;
        break;
      case 'RESTART':
        this.battleUntil = this.quietUntil = this.duckUntil = 0;
        break;
    }
  }

  mix(world: World) {
    const { tick, field, campaign } = world;
    if (!field || !campaign || world.fighter.hp <= 0) return null;
    if (campaign.data.ending || tick < this.quietUntil) return { track: 'wind', level: 1 } as const;
    const boss = field.boss;
    const gate = campaign.data.bosses.monolith ? field.eclipse : field.monolith;
    const near =
      !campaign.data.bosses[gate.kind] &&
      Math.hypot(world.x - gate.arena.x, world.z - gate.arena.z) < gate.arena.flatRadius + 6;
    const duck = tick < this.duckUntil ? cueLevel : 1;
    if (boss || near) {
      const track = boss?.kind ?? gate.kind;
      return {
        track: track === 'monolith' ? 'pillar' : 'umbra',
        level: boss && tick - this.bossAt >= 12 ? duck : 0,
      } as const;
    }
    if (campaign.menu || campaign.nearby(world)) return { track: 'ridge', level: 0.28 } as const;
    if (field.enemies.some((e) => e.hp > 0 && e.mode !== 'idle' && e.mode !== 'return'))
      this.battleUntil = tick + 150;
    return { track: tick < this.battleUntil ? 'skirmish' : 'ridge', level: duck } as const;
  }
}
