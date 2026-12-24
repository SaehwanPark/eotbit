import type { Duel } from '../../domain/progression/practice';
import type { Boss } from '../bosses/boss';
import { control } from '../controls';
import type { World } from '../worldRuntime';

export class Practice {
  result: 'won' | 'lost' | null = null;
  returning = false;
  constructor(
    readonly duel: Duel,
    private readonly charges: number,
  ) {}

  place(world: World) {
    this.result = null;
    const field = world.field!;
    for (const enemy of field.enemies) enemy.hp = 0;
    const arena = field[this.duel.target]!.initialArena;
    field.current = arena;
    world.x = arena.x;
    world.z = arena.z + Math.min(13, arena.flatRadius - 3);
    world.pitch = 0.278;
    world.yaw = world.facing = 0;
    world.ground = world.flight.floor = arena.elevation;
    world.rewards.resonance = 0;
    world.rewards.heals = this.charges;
  }

  won(world: World, boss: Boss) {
    this.result = 'won';
    boss.active = false;
    world.barrage.clear();
    world.releases.clear();
    world.emit({ type: 'BOSS_DEFEATED', boss: boss.kind, tick: world.tick });
  }

  handle(world: World, pressed: number) {
    if (pressed & control.interact) this.returning = true;
    if (this.returning) return true;
    if (!this.result) return false;
    if (pressed & control.restart) world.respawn();
    return true;
  }
}
