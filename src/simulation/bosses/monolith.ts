import {
  hasChain,
  chainStart,
  keeperCycles,
  keeperPatterns,
  fixedStone,
  keeperBeat,
  type Refuge,
  type KeeperStage,
} from '../../domain/bosses/keeper';
import { opposite } from '../../domain/combat/polarity';
import { payout } from '../../domain/progression/economy';
import { keepers } from '../../domain/progression/chapters';
import {
  advanceMonolith,
  beamDuration,
  monolithAction,
  monolithColor,
  type MonolithClock,
} from '../../domain/bosses/monolith';
import { entityId } from '../../domain/shared/units';
import type { Site } from '../../domain/world/graph';
import type { World } from '../worldRuntime';
import { Boss } from './boss';

export class Monolith extends Boss {
  gustWarning = false;
  private clock: MonolithClock = { phase: 1, since: 0 };

  constructor(arena: Site, stage = 1) {
    super(
      'monolith',
      keepers[stage - 1]!,
      arena,
      entityId(1000),
      1800 + 486 * (stage - 1) + 120 * Math.max(0, stage - 2) ** 2,
      payout(stage).keeper,
      'white',
    );
  }

  // The stone follows the current phase, including a mid-beam reset at 55% HP.
  get patternClock(): MonolithClock {
    return this.clock;
  }

  override heightAt(tick: number) {
    return this.ground + (tick < this.groggyUntil ? 1.47 : 2.24);
  }

  protected begin(world: World) {
    this.gustWarning = false;
    this.clock = { phase: 1, since: world.tick };
  }

  private switchPhase(world: World) {
    const tick = world.tick;
    this.clock = advanceMonolith(this.clock, tick, this.hp, this.maxHp);
    const color = monolithColor(this.clock, tick);
    const phaseChanged = this.phase !== this.clock.phase;
    if (!phaseChanged && color === this.polarity) return;
    if (phaseChanged) {
      this.phase = this.clock.phase;
      this.charge = 'idle';
      world.barrage.clear();
    }
    this.polarity = color;
    world.emit({
      tick,
      type: phaseChanged ? 'BOSS_PHASE' : 'BOSS_SWITCH',
      boss: this.kind,
      phase: this.phase,
      polarity: color,
    });
  }

  private fan(world: World) {
    const angle = this.aim(world);
    for (let i = -5; i <= 5; i++)
      this.shoot(world, this.x, this.z, angle + i * 0.17, 13, 13, this.polarity);
    world.emit({ type: 'VOLLEY', x: this.x, z: this.z, tick: world.tick, polarity: this.polarity });
  }

  private cross(world: World) {
    const angle = this.aim(world);
    // 좌우의 발사점에서 시작한 두 갈래가 예고한 위치에서 교차한다.
    for (let side = -1; side <= 1; side += 2) {
      const x = this.x + Math.cos(angle) * side * 3.2,
        z = this.z + Math.sin(angle) * side * 3.2;
      const aim = Math.atan2(world.x - x, z - world.z);
      for (let i = -2; i <= 2; i++) this.shoot(world, x, z, aim + i * 0.17, 19, 10, 'black');
    }
    world.emit({ type: 'CROSS_FIRE', tick: world.tick, polarity: 'black' });
  }

  private reversal(world: World) {
    const { tick, barrage } = world;
    if (this.extensionAt === null) {
      this.extensionAt = Math.max(this.groggyUntil, tick);
      this.charge = 'idle';
      barrage.clear();
    }
    if (tick < this.groggyUntil) {
      this.charge = 'idle';
      this.cue = '';
      barrage.beams[0]!.active = false;
      return;
    }
    const elapsed = tick - this.extensionAt;
    const age = elapsed % 420;
    const rush = elapsed % 840 < 420;
    const beam = barrage.beams[0]!;
    if (age === 0) {
      this.chain(world, rush ? '반전 돌격' : '반전 지면파');
      beam.aim(world, this.x, this.z, this.aim(world), this.polarity, 108);
    }
    if (age === 120 && beam.active) {
      this.polarity = opposite(this.polarity);
      beam.color = this.polarity;
      world.emit({
        type: 'BOSS_SWITCH',
        tick,
        boss: this.kind,
        phase: this.phase,
        polarity: this.polarity,
      });
    }
    const color = this.polarity === 'white' ? '흑' : '백';
    this.cue =
      age < 180
        ? (age < 120 ? '빔 → ' + color + '  ·  ' : '') + (rush ? '돌격 준비' : '지면파 준비')
        : '';
    if (rush) {
      if (age === 144) this.warn(world, 42);
      if (age === 186) this.dash(world);
      if (this.charge === 'rush') this.advanceDash(world, 34);
    } else if (age === 186) barrage.shock(world, this.x, this.z, this.polarity);
    if (age > 360) this.approach(this.arena.x, this.arena.z, 8);
  }

  private sequenceAt = 0;
  rock: Refuge | null = null;
  gustSide = 0;
  bell: 'both' | 'black' | null = null;
  override reset() {
    super.reset();
    this.sequenceAt = 0;
    this.gustWarning = false;
    this.gustSide = 0;
    this.rock = null;
    this.bell = null;
  }
  get refuge() {
    const { arena } = this;
    if (this.rock)
      return {
        x: arena.x + this.rock * 10,
        z: arena.z + this.rock * 6,
        ground: arena.elevation + 1.2,
        radius: 3,
      };
    if (this.gustSide)
      return {
        x: arena.x + fixedStone.x,
        z: arena.z + fixedStone.z,
        ground: arena.elevation,
        radius: fixedStone.radius,
      };
    return null;
  }
  sheltered(w: World) {
    const point = this.refuge;
    return !!point && Math.hypot(w.x - point.x, w.z - point.z) <= point.radius;
  }
  private sequence(w: World, stage: KeeperStage) {
    const { tick, barrage } = w;
    if (this.extensionAt === null) {
      this.sequenceAt = this.extensionAt = chainStart(
        stage,
        tick,
        this.groggyUntil,
        w.field!.clockwork?.age ?? 0,
      );
      this.charge = 'idle';
      this.gustWarning = false;
      barrage.clear();
    }
    this.cue = '';
    this.rock = null;
    this.bell = null;
    this.gustSide = 0;
    this.gustWarning = false;
    // 무방비가 다음 연계와 겹치면 첫 신호부터 다시 시작한다.
    if (tick - this.sequenceAt >= keeperCycles[stage])
      this.sequenceAt = chainStart(stage, tick, this.groggyUntil, w.field!.clockwork?.age ?? 0);
    if (tick < this.sequenceAt || tick < this.groggyUntil) {
      this.charge = 'idle';
      if (tick >= this.groggyUntil) this.approach(this.arena.x, this.arena.z, 7);
      return;
    }
    const age = tick - this.sequenceAt;
    if (age === 0) {
      this.chain(w, keeperPatterns[stage]);
      if (tick > this.extensionAt && stage !== 4) this.polarity = opposite(this.polarity);
    }
    const beat = keeperBeat(stage, age);
    // 쇠뿔의 첫 돌진을 쳐내면 남은 연계를 취소한다. 회피했다면 두 번째 조준을 새로 잡는다.
    const stopped = beat.kind === 'horn' && beat.second && this.groggyUntil > tick - age;
    switch (beat.kind) {
      case 'water':
        this.rock = beat.rock;
        if (beat.rock) {
          this.cue =
            beat.rock === 1 ? '첫 파도  ·  동쪽 마른 바위' : '둘째 파도  ·  서쪽 마른 바위';
          if (beat.cast) {
            this.polarity = beat.rock === 1 ? 'white' : 'black';
            barrage.tide(
              w,
              this.arena.x,
              this.arena.z - 20 * beat.rock,
              this.polarity,
              beat.rock === 1 ? Math.PI : 0,
              beat.rock,
            );
          }
        }
        break;
      case 'horn':
        if (!stopped && age < 230)
          this.cue = beat.second ? '재돌진  ·  바뀐 뿔 방향' : '돌진  ·  쳐내면 후속 취소';
        break;
      case 'bell':
        this.bell = age < 60 ? 'both' : age < 156 ? 'black' : null;
        this.cue =
          this.bell === 'both'
            ? '◇ 백  →  △ 흑  ·  교대 파동'
            : this.bell === 'black'
              ? '다음 파동  ·  △ 흑'
              : '';
        if (beat.pulse) {
          this.polarity = beat.pulse;
          barrage.shock(w, this.x, this.z, beat.pulse);
        }
        break;
      case 'guard':
        if (age < 128)
          this.cue =
            age < 60 ? '고정 지붕으로  ·  침수 뒤 돌격' : '지연 돌격  ·  금빛 고리를 보세요';
        if (age === 211) this.fan(w);
        break;
      case 'wind': {
        this.gustSide = beat.side;
        this.gustWarning = beat.side !== 0;
        if (this.gustWarning)
          this.cue = beat.side > 0 ? '첫 돌풍  →  ◇ 고정석' : '둘째 돌풍  ←  ◇ 고정석';
        if (beat.gust && !this.sheltered(w) && w.fighter.action.kind !== 'DODGE')
          w.field!.knockback(
            w,
            (beat.side * Math.PI) / 2,
            w.fighter.action.kind === 'GUARD' ? 1.2 : 5,
          );
        break;
      }
    }
    if (!stopped && beat.warning) this.warn(w, beat.warning);
    if (!stopped && beat.fire) this.dash(w);
    if (this.charge === 'rush') this.advanceDash(w, stage === 5 ? 39 : 36);
    else if (this.charge === 'idle' && !(stage === 3 && age < 230))
      this.approach(this.arena.x, this.arena.z, 7);
  }

  think(world: World) {
    if (!this.active) return;
    const { tick, barrage } = world;
    if (this.extensionAt === null) this.switchPhase(world);
    const stage = world.field!.layout.stageId;
    if (this.hard && hasChain(stage) && this.phase === 2) return this.sequence(world, stage);
    if (this.hard && stage === 1 && this.hp <= this.maxHp * 0.25) return this.reversal(world);
    if (tick < this.groggyUntil) {
      this.charge = 'idle';
      for (const beam of barrage.beams) beam.active = false;
      return;
    }
    const action = monolithAction(this.clock, tick);
    if (world.field!.layout.stageId === 6) {
      const age = (tick - this.clock.since) % 300;
      this.gustWarning = age >= 168 && age < 228;
      if (age === 107 && this.phase === 2) this.fan(world);
      if (age === 228 && world.fighter.action.kind !== 'DODGE')
        world.field!.knockback(
          world,
          this.aim(world),
          world.fighter.action.kind === 'GUARD' ? 1.2 : 5,
        );
    }
    if (world.field!.clockwork) {
      const beat = (tick - this.clock.since) % (this.phase === 1 ? 600 : 540);
      if (beat === 27) this.fan(world);
      if (beat === 68) this.warn(world, 52);
      if (beat === 120) this.dash(world);
      if (beat <= 158) {
        if (this.charge === 'rush') this.advanceDash(world, 39);
        return;
      }
    }
    if (world.field!.snow) {
      const beat = (tick - this.clock.since) % (this.phase === 1 ? 600 : 540);
      if (beat === 45 || beat === 139 || beat === 231)
        world.barrage.shock(world, this.x, this.z, this.polarity);
      if (action === 'fan') return;
    }
    if (world.field!.layout.stageId === 2 && (action === 'shock' || action === 'fan')) {
      world.barrage.tide(world, this.x, this.z, this.polarity, this.aim(world));
      if (action === 'fan' && (tick - this.clock.since) % 600 === 45) this.fan(world);
      return;
    }
    if (world.campaign!.data.stageId === 3) {
      const age = (tick - this.clock.since) % (this.phase === 1 ? 600 : 540);
      if (age === 40) this.warn(world, 54);
      if (age === 94) this.dash(world);
      if (age <= 140) {
        if (this.charge === 'rush') this.advanceDash(world, 36);
        return;
      }
    }
    switch (action) {
      case 'fan':
        this.fan(world);
        break;
      case 'shock':
        world.barrage.shock(world, this.x, this.z, this.polarity);
        break;
      case 'cross':
        this.cross(world);
        break;
      case 'aim':
        barrage.beams[0]!.aim(
          world,
          this.x,
          this.z,
          this.aim(world),
          this.polarity,
          beamDuration(this.clock),
        );
        break;
      case 'warn':
        this.warn(world);
        break;
      case 'rush':
        this.dash(world);
        break;
    }
    if (this.charge === 'rush') this.advanceDash(world, 34);
    else if (this.charge === 'idle' && !barrage.beams[0]!.active)
      this.approach(this.arena.x, this.arena.z, 8);
  }
}
