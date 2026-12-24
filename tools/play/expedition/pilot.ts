import type { Difficulty } from '../../../src/domain/progression/difficulty';
import assert from 'node:assert/strict';
import { FIXED_DT } from '../../../src/simulation/fixedLoop';
import { control, Controls } from '../../../src/simulation/controls';
import { World, type GameEvent } from '../../../src/simulation/worldRuntime';
import type { Seal } from '../../../src/domain/world/snow';
import type { Duel } from '../../../src/domain/progression/practice';
import type { Journey } from '../../../src/domain/progression/journey';
import { referenceSeed, type Point } from '../../../src/domain/world/graph';
import type { DeviceInput } from '../protocol';
import type { ScenarioStep } from '../scenario';

// 테스트 입력은 조작표에 적힌 물리 키로 고정해 브라우저 바인딩이 달라지면 실패하게 한다.
const keys = {
  forward: 'KeyW',
  back: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  turnLeft: 'ArrowLeft',
  turnRight: 'ArrowRight',
  lock: 'Tab',
  cycle: 'KeyC',
  dodge: 'KeyV',
  jump: 'Space',
  switch: 'ShiftLeft',
  ranged: 'KeyE',
  melee: 'KeyF',
  interact: 'KeyQ',
  heal: 'KeyH',
  confirm: 'Enter',
  up: 'ArrowUp',
  down: 'ArrowDown',
  restart: 'KeyR',
  close: 'Escape',
} as const;

export type Action = keyof typeof keys | 'guard' | 'attack';

function event(action: Action, down: boolean): DeviceInput {
  if (action === 'guard' || action === 'attack')
    return { kind: 'button', button: action === 'guard' ? 'right' : 'left', down };
  return { kind: 'key', code: keys[action], down };
}

// 별도의 시뮬레이션에서 전투를 읽고 키 입력표만 만든다. 실제 재생은 새 브라우저에서 한다.
export type Strategy = 'blade' | 'neutral' | 'ordinary' | 'counter' | 'auto';
export class Perfect extends Error {
  constructor(readonly press: number) {
    super('완벽 흡수 입력 ' + press);
  }
}
export interface Policy {
  strategy: Strategy;
  fieldCadence: number;
  bossCadence: number;
  select?: Difficulty;
  bladeBuild?: boolean;
  punish?: boolean;
  noRelease?: boolean;
  limit?: number;
  bossStyle?: 'melee' | 'kite';
  finalStyle?: 'melee' | 'kite' | 'counter';
  finalCadence?: number;
  nightCadence?: number;
  lateCadence?: number;
  avoid: Set<number>;
  oneAttempt?: boolean;
  stopAtMidpoint?: boolean;
}
export class Pilot {
  demonstrate = false;
  firstSigil?: 'white' | 'black';
  policy?: Policy;
  private lastPress = 0;
  overflow = 0;
  absorbed = 0;
  strategy: Strategy = 'auto';
  fieldCadence: number | undefined;
  readonly events: GameEvent[] = [];
  readonly world;
  readonly field;
  readonly campaign;

  constructor(start: number | Journey = referenceSeed, duel?: Duel) {
    const seed = typeof start === 'number' ? start : start.seed;
    const saved = typeof start === 'number' ? undefined : start;
    this.world = new World(seed, (e) => this.events.push(e), 'field', saved, duel);
    this.field = this.world.field!;
    this.campaign = this.world.campaign!;
  }
  readonly time = { boss: 0, combat: 0, platform: 0, travel: 0, rest: 0 };
  readonly chambers: Partial<Record<Seal, number>> = {};
  combatJumps = 0;
  get healAfter() {
    const { maxHp, heal } = this.world.fighter.stats;
    if (this.policy?.bladeBuild || this.policy?.punish) return heal;
    return this.field.layout.generatorVersion === 5 ? 38 : Math.min(heal * 0.85, maxHp * 0.42);
  }
  readonly checkpoints: {
    length: number;
    site: number;
    hp: number;
    checkpoint: string;
    cleared: boolean;
    echo: boolean;
  }[] = [];
  readonly steps: ScenarioStep[] = [];
  private readonly controls = new Controls();
  private readonly held = new Set<Action>();

  act(ticks: number, hold: Action[] = [], tap: Action[] = []) {
    assert(
      ticks > 0 && ticks <= 3600 && this.world.tick < 90000,
      '탐색 경로가 제한 시간을 넘었습니다.',
    );
    if (
      (this.strategy === 'blade' || this.policy?.noRelease) &&
      tap.some((k) => k === 'ranged' || k === 'melee')
    )
      throw Error('해방 금지');
    if (this.strategy === 'ordinary' && hold.includes('guard') && !this.held.has('guard')) {
      this.lastPress = this.world.tick + 1;
      if (this.policy?.avoid.has(this.lastPress)) hold = hold.filter((k) => k !== 'guard');
    }
    const input: DeviceInput[] = [];
    const press = (key: Action, down: boolean) => {
      input.push(event(key, down));
      this.controls.set(control[key], down);
      if (down) this.held.add(key);
      else this.held.delete(key);
    };
    for (const key of this.held) if (!hold.includes(key)) press(key, false);
    for (const key of tap) {
      press(key, true);
      press(key, false);
    }
    for (const key of hold) if (!this.held.has(key)) press(key, true);
    const prev = this.steps.at(-1);
    if (!input.length && prev && !prev.expect && prev.ticks + ticks <= 3600) prev.ticks += ticks;
    else this.steps.push({ ticks, input });
    for (let i = 0; i < ticks; i++) {
      const { fighter } = this.world;
      const { overflow, absorbed } = fighter;
      const from = this.events.length;
      this.world.advance(this.controls);
      this.overflow += fighter.overflow - overflow;
      this.absorbed += fighter.absorbed - absorbed;
      if (this.policy && this.strategy === 'ordinary') {
        for (let j = from; j < this.events.length; j++) {
          const type = this.events[j]!.type;
          if (type === 'PERFECT_ABSORB' || type === 'PERFECT_BEAM')
            throw new Perfect(this.lastPress);
        }
      }
      // 이동 중인 전투와 점프도 한 틱에 한 항목에만 넣는다.
      const key = this.campaign.menu
        ? 'rest'
        : this.field.boss
          ? 'boss'
          : this.field.enemies.some((e) => e.hp > 0 && e.mode !== 'idle' && e.mode !== 'return')
            ? 'combat'
            : this.field.traversal.active
              ? 'platform'
              : 'travel';
      this.time[key]++;
      if ((key === 'combat' || key === 'boss') && this.world.fighter.launched) this.combatJumps++;
    }
  }

  checkpoint(capture = false) {
    const step = this.steps.at(-1)!;
    const { kills, clears, ending, bosses, checkpoint, echo } = this.campaign.data;
    const { hp, polarity } = this.world.fighter;
    this.checkpoints.push({
      length: this.steps.length,
      site: this.field.current.id,
      hp,
      checkpoint,
      cleared: this.field.cleared.has(this.field.current.id),
      echo: !!echo,
    });
    step.expect = {
      ...(ending && this.campaign.finaleAt === null
        ? { endingVisible: true, unlockedStage: Math.min(7, this.campaign.data.stageId + 1) }
        : {}),
      field: { site: this.field.current.id },
      player: { hp, polarity, airborne: this.world.fighter.airborne },
      journey: {
        ...(this.campaign.data.stageId === 7
          ? {
              ...(this.campaign.data.night ? { night: true } : {}),
              completions: this.campaign.data.completions,
            }
          : {}),
        kills,
        ...(this.campaign.data.seals ? { seals: [...this.campaign.data.seals] } : {}),
        corridorClaimed: this.campaign.data.corridorClaimed,
        shortcutOpen: this.campaign.data.shortcutOpen,
        clears,
        ending,
        bosses: { ...bosses },
        checkpoint,
        echo: echo ? { amount: echo.amount } : null,
      },
      progression: { resonance: this.world.rewards.resonance, heals: this.world.rewards.heals },
    };
    if (capture) step.capture = true;
  }

  distance(point: Point) {
    return Math.hypot(this.world.x - point.x, this.world.z - point.z);
  }

  private bearing(point: Point) {
    const { x, z, yaw } = this.world;
    const diff = Math.atan2(point.x - x, z - point.z) - yaw;
    return Math.atan2(Math.sin(diff), Math.cos(diff));
  }

  turn(target: Point) {
    if (this.world.locked) this.act(6, [], ['lock']);
    const delta = this.bearing(target);
    const ticks = Math.round(Math.abs(delta) / (2.4 * FIXED_DT));
    if (ticks) this.act(ticks, [delta < 0 ? 'turnLeft' : 'turnRight']);
  }

  walk(target: Point, stop: number) {
    if (this.distance(target) <= stop) return;
    this.turn(target);
    let stuck = 0;
    const stride = this.world.tuning.walkSpeed * FIXED_DT;
    while (this.distance(target) > stop) {
      assert(this.world.fighter.hp > 0, '이동 중 쓰러졌습니다.');
      const before = this.distance(target);
      if (Math.abs(this.bearing(target)) > 0.25) this.turn(target);
      const ticks = Math.ceil((before - stop) / stride);
      this.act(Math.min(30, Math.max(2, ticks)), ['forward']);
      if (this.distance(target) < before - 0.025) {
        stuck = 0;
        continue;
      }
      stuck++;
      assert(
        stuck <= 6,
        '진입로가 막혔습니다.' +
          JSON.stringify({ x: this.world.x, z: this.world.z, y: this.world.ground, target }),
      );
      if (
        this.field.traversal.blockedAt(
          {
            x: this.world.x + Math.sin(this.world.yaw) * 0.4,
            z: this.world.z - Math.cos(this.world.yaw) * 0.4,
          },
          0.65,
        )
      ) {
        this.act(34, ['right']);
        continue;
      }
      if (this.field.layout.generatorVersion === 5) this.act(27, ['forward'], ['jump']);
      this.act(18, ['forward', stuck % 2 ? 'left' : 'right']);
    }
  }
}
