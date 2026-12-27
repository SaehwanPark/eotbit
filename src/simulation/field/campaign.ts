import {
  begin,
  changeRating,
  cycleDifficulty,
  type Difficulty,
} from '../../domain/progression/difficulty';
import { duels } from '../../domain/progression/practice';
import { destinations, travelTo, lastPlayable } from '../../domain/progression/travel';
import { Flight } from '../flight';
import { freeView } from '../cameraFrame';
import {
  openingTicks,
  sunsetTicks,
  nightDistance,
  finaleTicks,
} from '../../domain/progression/story';
import { departure } from '../../domain/world/graph';
import { emptyCombo } from '../../domain/progression/combo';
import { forge, levelUp, equipCore, statKeys, type Build } from '../../domain/progression/growth';
import {
  canRest,
  echoAt,
  unlocked,
  ownedCores,
  nextRun,
  shrineHeals,
  type Journey,
  type Shrine,
} from '../../domain/progression/journey';
import type { Polarity } from '../../domain/combat/polarity';
import { mulberry32 } from '../../domain/shared/prng';
import { control, type Controls } from '../controls';
import type { Rewards } from '../rewards';
import type { World } from '../worldRuntime';
import { Fighter } from '../fighter';

export const rows = [...statKeys, 'forgeWhite', 'forgeBlack', 'white', 'black', 'chip'] as const;
export type ShrineRow = (typeof rows)[number];

export class Campaign {
  data: Omit<Journey, 'resonance' | 'heals'>;
  menu = false;
  opening = false;
  confirmingRun = false;
  choice: 'start' | 'shrine' | null = null;
  candidate: Difficulty = 'normal';
  practiceDifficulty: Difficulty = 'easy';
  openingAt = 0;
  private choose(world: World, pressed: number) {
    if (pressed & (control.interact | control.close)) {
      if (this.choice === 'shrine') this.choice = null;
      else this.candidate = 'normal';
      return;
    }
    if (pressed & (control.forward | control.up | control.turnLeft))
      this.candidate = cycleDifficulty(this.candidate, -1);
    else if (pressed & (control.back | control.down | control.turnRight))
      this.candidate = cycleDifficulty(this.candidate, 1);
    if (!(pressed & control.confirm)) return;
    if (this.choice === 'start') {
      this.update({ rating: begin(this.candidate) });
      world.field!.deploy(this.candidate === 'hard');
      this.opening = true;
      this.openingAt = world.tick;
    } else {
      this.update({ rating: changeRating(this.data.rating, this.candidate) });
      world.respawn();
      this.message = '난이도 변경 완료';
    }
    this.choice = null;
  }
  transit = false;
  mapIndex: number | null = null;
  practiceIndex: number | null = null;
  practiceRequest: number | null = null;
  get destinations() {
    return destinations(this.data);
  }
  get localEcho() {
    const { echo, stageId } = this.data;
    return (echo?.stageId ?? 1) === stageId ? echo : null;
  }
  private travel(world: World, target: ReturnType<typeof destinations>[number]) {
    const next = travelTo(this.snapshot(), target.stageId, target.checkpoint);
    if (!next) return;
    this.transfer(world, { ...next, heals: Math.max(next.heals, shrineHeals) });
  }

  private transfer(world: World, next: Journey) {
    this.transit = next.stageId !== this.data.stageId;
    const { resonance, heals, ...progress } = next;
    this.rewards.resonance = resonance;
    this.rewards.heals = heals;
    // 장별 선택 값은 출발지에만 남긴다.
    this.data = progress;
    this.dirty = true;
    this.menu = false;
    this.mapIndex = null;
    if (!this.transit) world.respawn();
  }
  cursor = 0;
  message = '';
  dirty = false;
  lastHeal = -Infinity;
  lastClaim = -Infinity;
  claimed = 0;
  victoryAt = -Infinity;
  sunsetAt: number | null = null;
  finaleAt: number | null = null;
  get showingExit() {
    return this.data.ending && this.finaleAt === null;
  }

  constructor(
    saved: Journey,
    private readonly rewards: Rewards,
  ) {
    const { resonance, heals, ...progress } = saved;
    rewards.resonance = resonance;
    rewards.heals = heals;
    this.data = progress;
    this.opening = !saved.introSeen;
  }

  snapshot(): Journey {
    return { ...this.data, resonance: this.rewards.resonance, heals: this.rewards.heals };
  }

  update(change: Partial<Campaign['data']>) {
    this.data = { ...this.data, ...change };
    this.dirty = true;
  }

  nearby(world: World) {
    for (const stone of world.field!.stones) {
      if ((world.x - stone.x) ** 2 + (world.z - stone.z) ** 2 <= 4.5 ** 2) return stone;
    }
    return null;
  }

  private activate(kind: Shrine) {
    const { activated } = this.data;
    this.update({
      checkpoint: kind,
      activated: activated.includes(kind) ? activated : [...activated, kind],
    });
  }

  place(world: World) {
    const field = world.field!;
    const site = field.layout.graph.main.find((s) => s.kind === this.data.checkpoint)!;
    field.current = site;
    const { ux, uz, yaw } = departure(field.layout.graph, site);
    world.x = site.x - 5 * ux;
    world.z = site.z - 5 * uz;
    world.yaw = world.facing = yaw;
    world.ground = site.elevation;
    this.rewards.combo = emptyCombo;
    this.rewards.lastTriple = -Infinity;
    this.lastClaim = this.lastHeal = -Infinity;
    this.victoryAt = -Infinity;
  }

  reward(world: World, polarity: Polarity, triple: boolean) {
    const { kills, seed, build } = this.data;
    const crystals = build.crystals;
    const drop =
      triple ||
      mulberry32(seed ^ Math.imul(kills + 1, 0x27d4eb2d))() <
        (this.data.stageId === 1 ? 0.2 : 0.12);
    this.update({
      kills: kills + 1,
      build: drop
        ? { ...build, crystals: { ...crystals, [polarity]: crystals[polarity] + 1 } }
        : build,
    });
    if (drop) world.emit({ type: 'CRYSTAL', tick: world.tick, polarity });
  }

  fall(world: World) {
    // 잔향은 하나만 남긴다. 재사망 시 손에 든 울림이 없다면 이전 잔향도 사라진다.
    const p =
      world.fighter.airborne || world.field!.traversal.standing
        ? world.field!.traversal.safe
        : world;
    const boss = world.field!.eclipse;
    const source = boss.active && (boss.crossing || boss.elevated) ? boss.initialArena : p;
    const drop = echoAt(world.field!.layout.graph, source.x, source.z, this.rewards.resonance);
    const layer = world.field!.traversal.layer(p, 'y' in p ? p.y : world.ground);
    const echo = drop && layer && drop.x === p.x && drop.z === p.z ? { ...drop, layer } : drop;
    this.rewards.resonance = 0;
    this.update({
      echo: echo && this.data.stageId !== 1 ? { ...echo, stageId: this.data.stageId } : echo,
    });
    if (echo) world.emit({ type: 'ECHO_DROPPED', tick: world.tick, ...echo });
  }

  collect(world: World) {
    const echo = this.localEcho;
    if (
      !echo ||
      Math.hypot(world.x - echo.x, world.z - echo.z) > 1.8 ||
      (echo.layer &&
        world.field!.traversal.layer(world, world.ground) !== echo.layer &&
        Math.abs(world.field!.traversal.echoHeight(echo) - world.ground) > 0.25) ||
      Math.abs(world.field!.traversal.echoHeight(echo) - world.ground) > 1.8
    )
      return;
    this.rewards.resonance += echo.amount;
    this.update({ echo: null });
    this.lastClaim = world.tick;
    this.claimed = echo.amount;
    world.emit({ type: 'ECHO_RECOVERED', tick: world.tick, amount: echo.amount });
  }

  private apply(world: World, key: ShrineRow) {
    const { build } = this.data;
    const bosses = unlocked(this.data);
    let next: Build | null;
    switch (key) {
      case 'forgeWhite':
      case 'forgeBlack':
        next = forge(build, key === 'forgeWhite' ? 'white' : 'black');
        this.message = next
          ? '빛칼 강화 완료'
          : build.saber >= 10
            ? '최대 강화'
            : '결정이 부족합니다';
        break;
      case 'white':
      case 'black': {
        const owned = ownedCores(this.data);
        if (owned.length === 0) {
          this.message = '선돌지기 처치 후 이용 가능';
          return;
        }
        const active = build.cores[key];
        const core = owned[active === null ? 0 : owned.indexOf(active) + 1] ?? null;
        next = equipCore(build, bosses, key, core);
        this.message = core ? '빛씨 장착' : '빛씨 해제';
        break;
      }
      case 'chip':
        if (!bosses.eclipse) {
          this.message = '그늘바람 처치 후 이용 가능';
          return;
        }
        next = { ...build, split: !build.split };
        this.message = next.split ? '갈래빛 장착' : '갈래빛 해제';
        break;
      default: {
        const result = levelUp(build, key, this.rewards.resonance);
        if (!result) {
          this.message = build.stats[key] >= 99 ? '최대 능력치' : '울림이 부족합니다';
          return;
        }
        this.rewards.resonance = result.balance;
        next = result.build;
        this.message = '능력치 상승';
      }
    }
    if (!next) return;
    this.update({ build: next });
    world.fighter = new Fighter(world.emit, next);
    world.emit({ type: 'UPGRADE', tick: world.tick, key });
  }

  private navigate(world: World, pressed: number) {
    const direction =
      pressed & (control.forward | control.up)
        ? -1
        : pressed & (control.back | control.down)
          ? 1
          : 0;
    if (this.practiceIndex !== null) {
      if (pressed & (control.close | control.interact | control.heal)) this.practiceIndex = null;
      else if (pressed & (control.turnLeft | control.turnRight))
        this.practiceDifficulty = cycleDifficulty(
          this.practiceDifficulty,
          pressed & control.turnLeft ? -1 : 1,
        );
      else if (pressed & control.confirm) this.practiceRequest = this.practiceIndex;
      else this.practiceIndex = (this.practiceIndex + duels.length + direction) % duels.length;
      return;
    }
    if (pressed & control.lock) {
      this.mapIndex = this.mapIndex === null ? 0 : null;
      this.message = '';
      return;
    }
    if (this.mapIndex !== null) {
      const list = this.destinations;
      if (pressed & (control.close | control.interact)) this.mapIndex = null;
      else if (pressed & control.confirm) this.travel(world, list[this.mapIndex]!);
      else this.mapIndex = (this.mapIndex + list.length + direction) % list.length;
      return;
    }
    if (pressed & control.ranged && !world.inCombat) {
      this.choice = 'shrine';
      this.candidate = this.data.rating.difficulty;
      return;
    }
    if (this.data.completions && pressed & control.heal) {
      this.practiceDifficulty = this.data.rating.difficulty;
      this.practiceIndex = 0;
      this.message = '';
      return;
    }
    if (this.data.completions && pressed & control.cycle) {
      this.finaleAt = world.tick;
      this.menu = false;
      return;
    }
    if (this.data.bosses.eclipse && pressed & control.restart) {
      this.menu = false;
      this.update({ ending: true });
      this.victoryAt = world.tick;
      return;
    }
    if (pressed & (control.interact | control.close)) {
      this.menu = false;
      world.emit({ type: 'LEAVE_SHRINE', tick: world.tick });
      return;
    }
    if (direction) {
      this.cursor = (this.cursor + direction + rows.length) % rows.length;
      this.message = '';
    }
    if (pressed & control.confirm) this.apply(world, rows[this.cursor]!);
  }

  handle(world: World, input: Controls) {
    const { pressed } = input;
    if (this.transit) return true;
    if (this.choice) {
      this.choose(world, pressed);
      return true;
    }
    if (this.opening) {
      if (!this.data.introSeen) this.update({ introSeen: true });
      if (pressed || world.tick - this.openingAt >= openingTicks) this.opening = false;
      return true;
    }
    if (this.sunsetAt !== null) {
      if (world.tick - this.sunsetAt >= sunsetTicks) {
        this.sunsetAt = null;
        const field = world.field!;
        const boss = field.night!;
        world.x = boss.arena.x;
        world.z = boss.arena.z + nightDistance;
        world.ground = boss.arena.elevation;
        world.yaw = world.facing = 0;
        world.pitch = freeView.tilt;
        world.fighter = new Fighter(world.emit, this.data.build);
        world.flight = new Flight();
        world.flight.floor = world.ground;
        world.locked = null;
        world.moving = false;
        field.traversal.reset(world);
        field.current = boss.arena;
        boss.tryEnter(world);
        world.view.update(world, true);
      }
      return true;
    }
    if (this.finaleAt !== null) {
      if (pressed & control.confirm || world.tick - this.finaleAt >= finaleTicks) {
        this.finaleAt = null;
        if (!this.data.ending) this.menu = true;
      }
      return true;
    }
    if (this.data.ending) {
      if (world.tick - this.victoryAt < 30) return true;
      if (this.confirmingRun) {
        if (pressed & (control.up | control.turnLeft))
          this.candidate = cycleDifficulty(this.candidate, -1);
        if (pressed & (control.down | control.turnRight))
          this.candidate = cycleDifficulty(this.candidate, 1);
        if (pressed & (control.interact | control.close)) this.confirmingRun = false;
        else if (pressed & control.confirm) {
          this.confirmingRun = false;
          this.transfer(world, {
            ...nextRun(this.snapshot()),
            rating: begin(this.candidate, this.data.rating.best),
          });
        }
      } else if (pressed & control.confirm && this.data.stageId === 7 && this.data.completions) {
        this.candidate = this.data.rating.difficulty;
        this.confirmingRun = true;
      } else if (pressed & control.confirm && this.data.stageId < lastPlayable) {
        const target = this.destinations.find((d) => d.stageId === this.data.stageId + 1);
        if (target) this.travel(world, target);
      } else if (pressed & (control.interact | control.close)) {
        this.update({ ending: false });
        world.respawn();
      }
      return true;
    }
    if (this.menu) {
      this.navigate(world, pressed);
      return true;
    }
    const shortcut = world.field!.shortcut;
    if (shortcut.riding) {
      shortcut.advance(world);
      return true;
    }
    if (world.fighter.airborne || world.fighter.action.kind !== 'LOCOMOTION') return false;
    if (pressed & control.interact) {
      if (world.field!.rift?.use(world)) return true;
      if (world.field!.clockwork?.use(world)) return true;
      if (world.field!.snow?.use(world)) return true;
      if (shortcut.use(world)) return true;
      const stone = this.nearby(world);
      if (stone && !world.inCombat && canRest(stone.kind, this.data.bosses)) {
        this.activate(stone.kind);
        world.respawn();
        if (this.rewards.heals < shrineHeals) this.rewards.heals = shrineHeals;
        this.cursor = 0;
        this.menu = true;
        this.message = '휴식 완료';
        world.emit({ type: 'REST', tick: world.tick, shrine: stone.kind });
        return true;
      }
    }
    const { fighter } = world;
    const missing = fighter.stats.maxHp - fighter.hp;
    const manualHeal = !!(pressed & control.heal) && missing > 0;
    const autoHeal = input.autoHeal && missing >= fighter.stats.heal;
    if (this.rewards.heals > 0 && fighter.hp > 0 && (manualHeal || autoHeal)) {
      const amount = Math.min(missing, fighter.stats.heal);
      fighter.hp += amount;
      this.rewards.heals--;
      this.lastHeal = world.tick;
      this.dirty = true;
      world.emit({ type: 'HEAL', tick: world.tick, amount });
    }
    return false;
  }
}
