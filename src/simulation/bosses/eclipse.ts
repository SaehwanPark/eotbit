import { chainStart, hasChain, type KeeperStage } from '../../domain/bosses/keeper';
import {
  type FiringLine,
  lineOffsets,
  rulerRush,
  rulerCycles,
  rulerPatterns,
  cracksAt,
  crossAt,
  riftCue,
} from '../../domain/bosses/ruler';
import { payout } from '../../domain/progression/economy';
import { type Fissure, intersectsCrack } from '../../domain/world/gorge';
import { rulers } from '../../domain/progression/chapters';
import {
  advanceEclipse,
  eclipseAction,
  openEclipse,
  ticksUntilWave,
  type EclipseClock,
} from '../../domain/bosses/eclipse';
import { hazards } from '../../domain/combat/constants';
import { opposite, type Polarity } from '../../domain/combat/polarity';
import { entityId } from '../../domain/shared/units';
import type { Point, Site } from '../../domain/world/graph';
import { Enemy } from '../enemyRuntime';
import type { World } from '../worldRuntime';
import { Boss } from './boss';

class ResonanceDrone extends Enemy {
  nextShot = Infinity;
  mirage = false;
  constructor(readonly slot: number) {
    super(entityId(1100 + slot), 0, 0, 'black', 40, 100);
    this.hp = 0;
  }
  override heightAt() {
    if (this.mirage) return this.ground + 1.45;
    return this.ground + (this.slot === 1 ? 3.7 : 2.05);
  }
  summon(knight: Eclipse, angle: number) {
    const side = this.slot === 0 ? -4.4 : this.slot === 1 ? -1.5 : 3.55;
    this.x = knight.x + Math.cos(angle) * side + Math.sin(angle) * 2;
    this.z = knight.z + Math.sin(angle) * side - Math.cos(angle) * 2;
    this.ground = knight.ground;
    this.polarity = opposite(knight.polarity);
    this.hp = this.maxHp;
    this.lastHit = this.lastSwing = -Infinity;
    this.groggyUntil = 0;
  }
}

export class Eclipse extends Boss {
  readonly drones = [new ResonanceDrone(0), new ResonanceDrone(1), new ResonanceDrone(2)];
  mistakeAt = -Infinity;
  reflectionAt = -Infinity;
  sigil = 0;
  readonly summit: Site;
  readonly vent: Point;
  private ascent: { tick: number; x: number; z: number } | null = null;
  elevated = false;
  get crossing() {
    return this.ascent !== null;
  }
  override get arena() {
    return this.elevated ? this.summit : this.initialArena;
  }
  onSummit(p: Point, feet: number) {
    return (
      (this.elevated || this.crossing) &&
      feet >= this.summit.elevation - 1e-6 &&
      Math.hypot(p.x - this.summit.x, p.z - this.summit.z) <= this.summit.flatRadius
    );
  }
  override hurt(damage: number, tick: number) {
    if (!this.crossing) super.hurt(damage, tick);
  }
  private clock: EclipseClock;
  private flankX = 0;
  private flankZ = 0;
  private followUp: 'none' | 'pending' | 'due' | 'aimed' = 'none';
  moving = false;
  stride = 0;
  slamAt = -Infinity;
  fissures: Fissure[] = [];
  private takeoffX = 0;
  private takeoffZ = 0;
  slamX = 0;
  slamZ = 0;
  readonly slamRadius = 4.5;
  waveAt = -Infinity;
  waveAngle = 0;

  constructor(arena: Site, stage = 1) {
    super(
      'eclipse',
      rulers[stage - 1]!,
      arena,
      entityId(1200),
      3000 + 810 * (stage - 1) + 165 * Math.max(0, Math.min(stage, 6) - 2) ** 2,
      payout(stage).ruler,
      'white',
    );
    this.summit = { ...arena, z: arena.z - 38, elevation: arena.elevation + 3.2, flatRadius: 21 };
    this.vent = { x: arena.x, z: arena.z - 16 };
    this.clock = openEclipse(0, this.maxHp);
  }

  override reset() {
    this.elevated = false;
    this.ascent = null;
    super.reset();
    for (const drone of this.drones) drone.hp = 0;
    this.mistakeAt = this.reflectionAt = -Infinity;
    this.sigil = 0;
    this.fissures = [];
    this.lines = [];
    this.sequenceAt = 0;
    this.reflectAngle = 0;
    this.slamAt = this.waveAt = -Infinity;
    this.lift = 0;
    this.followUp = 'none';
    this.stride = 0;
    this.moving = false;
  }

  protected begin(world: World) {
    this.clock = openEclipse(world.tick, this.hp);
  }

  override defeated(world: World) {
    super.defeated(world);
    for (const drone of this.drones) drone.hp = 0;
    world.releases.clear();
  }

  private tide(world: World) {
    const angle = this.aim(world);
    world.barrage.tide(world, this.x, this.z, this.polarity, angle);
    for (let j = -3; j <= 3; j++) {
      const a = angle + j * 0.33;
      world.barrage.shots.spawn(
        j === 0 ? this.polarity : j % 2 ? 'white' : 'black',
        this.x,
        this.ground + hazards.playerHeight,
        this.z,
        Math.sin(a) * 11,
        0,
        -Math.cos(a) * 11,
        10,
        0.35,
        510,
        0,
        true,
      );
    }
  }

  ticksUntilWave(tick: number) {
    return this.active && tick >= this.groggyUntil ? ticksUntilWave(this.clock, tick) : Infinity;
  }

  private wave(world: World) {
    this.waveAt = world.tick;
    if (world.campaign!.data.stageId === 2) return this.tide(world);
    const angle = this.aim(world);
    this.waveAngle = angle;
    this.shoot(world, this.x, this.z, angle, 17, 12, this.polarity);
    // 좌우 검기는 중앙보다 조금 늦게 도착하여 퍼펙트 흡수의 오라에 들어온다.
    for (const side of [-1, 1]) {
      const x = this.x + Math.cos(angle) * side * 2.45,
        z = this.z + Math.sin(angle) * side * 2.45;
      this.shoot(world, x, z, Math.atan2(world.x - x, z - world.z), 15, 7, this.polarity);
      this.shoot(world, this.x, this.z, angle + side * 0.32, 16, 9, this.polarity);
    }
    world.emit({ type: 'SWORD_WAVE', tick: world.tick, polarity: this.polarity });
  }

  private summon(world: World) {
    if (this.drones.some((d) => d.hp > 0)) return;
    const angle = this.aim(world);
    for (const drone of this.drones) {
      drone.summon(this, angle);
      drone.nextShot = world.tick + 95 + drone.slot * 38;
    }
    world.emit({ type: 'DRONE_TRIO', tick: world.tick, polarity: opposite(this.polarity) });
  }

  private reflect(world: World, shift?: boolean) {
    const { tick } = world;
    if (this.drones.some((d) => d.lastHit === tick)) {
      this.mistakeAt = tick;
      for (const d of this.drones) d.hp = 0;
      world.barrage.shock(world, this.x, this.z, this.polarity);
    }
    if (
      shift !== undefined
        ? !shift
        : (tick - this.clock.since) % 450 !== 60 ||
          tick < this.groggyUntil ||
          tick - this.mistakeAt < 90
    )
      return;
    this.reflectionAt = tick;
    this.sigil = (this.sigil + 1) % 3;
    const angle = shift ? this.reflectAngle : this.aim(world);
    for (const [i, unit] of [this, ...this.drones.slice(0, 2)].entries()) {
      const side = (((i + this.sigil + 1) % 3) - 1) * 5.4;
      unit.x = this.arena.x + Math.cos(angle) * side;
      unit.z = this.arena.z + Math.sin(angle) * side;
      if (unit instanceof ResonanceDrone) {
        unit.hp = unit.maxHp;
        unit.ground = this.ground;
        unit.mirage = true;
        unit.polarity = this.polarity;
        unit.lastHit = unit.lastSwing = -Infinity;
        unit.nextShot = tick + 97 + unit.slot * 63;
      }
    }
    if (world.locked) {
      world.locked = null;
      world.emit({ type: 'LOCK', target: null, tick });
    }
  }

  private support(world: World) {
    for (const drone of this.drones) {
      if (drone.hp <= 0 || world.tick < drone.nextShot) continue;
      drone.nextShot = world.tick + 168;
      const angle = Math.atan2(world.x - drone.x, drone.z - world.z);
      const d = Math.max(1, Math.hypot(world.x - drone.x, world.z - drone.z));
      world.barrage.shots.spawn(
        drone.polarity,
        drone.x,
        drone.heightAt(),
        drone.z,
        Math.sin(angle) * 12,
        ((world.ground + hazards.playerHeight - drone.heightAt()) * 12) / d,
        -Math.cos(angle) * 12,
        10,
        0.34,
        140,
      );
      world.emit({
        type: 'VOLLEY',
        x: drone.x,
        z: drone.z,
        tick: world.tick,
        polarity: drone.polarity,
      });
    }
  }

  private ring(world: World, color: Polarity) {
    const angle = this.aim(world);
    for (let i = 0; i < 36; i++)
      this.shoot(world, this.x, this.z, angle + (i * Math.PI) / 18, 14, 14, color);
    world.emit({ type: 'DUAL_RING', polarity: color, tick: world.tick });
  }

  private crossBeam(world: World) {
    const angle = this.aim(world);
    for (let i = 0; i < 4; i++)
      world.barrage.beams[i]!.aim(
        world,
        this.x,
        this.z,
        angle + (i * Math.PI) / 2,
        this.polarity,
        75,
      );
  }

  private homing(world: World) {
    const angle = this.aim(world);
    const color = opposite(this.polarity);
    for (const side of [-1, 1]) {
      const x = this.x + side * Math.cos(angle) * 5,
        z = this.z + side * Math.sin(angle) * 5;
      world.barrage.shots.spawn(
        color,
        x,
        this.ground + hazards.playerHeight,
        z,
        Math.sin(angle) * 15,
        0,
        -Math.cos(angle) * 15,
        14,
        0.36,
        150,
        65,
      );
    }
    world.emit({ type: 'SIDE_HOMING', polarity: color, tick: world.tick });
  }

  private leap(world: World) {
    this.takeoffX = this.x;
    this.takeoffZ = this.z;
    this.slamX = world.x;
    this.slamZ = world.z;
    this.slamAt = world.tick + 60;
    world.emit({
      type: 'SLAM_WARNING',
      tick: world.tick,
      x: this.slamX,
      z: this.slamZ,
      radius: this.slamRadius,
    });
  }

  private arc(tick: number) {
    if (tick > this.slamAt) return;
    const t = 1 - (this.slamAt - tick) / 60;
    const angle = Math.atan2(this.slamX - this.takeoffX, this.takeoffZ - this.slamZ);
    const dx = this.slamX - Math.sin(angle) * 1.95 - this.takeoffX;
    const dz = this.slamZ + Math.cos(angle) * 1.95 - this.takeoffZ;
    this.x = this.takeoffX + dx * t;
    this.z = this.takeoffZ + dz * t;
    this.lift = 4.3 * 4 * t * (1 - t);
  }

  private land(world: World) {
    if (this.slamAt !== world.tick) return;
    if (world.campaign!.data.stageId === 3) {
      const angle = this.aim(world);
      this.fissures = [{ x: this.slamX, z: this.slamZ, angle, at: world.tick + 75 }];
      if (this.phase === 2)
        this.fissures.push({
          x: this.slamX,
          z: this.slamZ,
          angle: angle + Math.PI / 2,
          at: world.tick + 153,
        });
      world.barrage.shock(world, this.x, this.z, this.polarity);
    }
    world.emit({
      type: 'SLAM',
      tick: world.tick,
      x: this.slamX,
      z: this.slamZ,
      radius: this.slamRadius,
    });
    if (Math.hypot(world.x - this.slamX, world.z - this.slamZ) <= this.slamRadius)
      world.defend({ kind: 'slam', damage: 32 }, this.slamX - world.x, this.slamZ - world.z);
  }

  private move(age: number) {
    if (this.charge !== 'idle') return;
    if (this.phase === 1 && age >= 220 && age < 252) {
      this.approach(this.flankX, this.flankZ, 12);
    } else if (
      age < 60 ||
      (this.phase === 1 && age >= 440 && age < 595) ||
      (this.phase === 2 && (age < 160 || (age > 575 && age < 624)))
    ) {
      this.approach(this.arena.x, this.arena.z, 10);
    }
  }

  private pattern(world: World, action: ReturnType<typeof eclipseAction>) {
    switch (action) {
      case 'wave':
        this.wave(world);
        break;
      case 'flank': {
        const angle = this.aim(world);
        this.flankX = this.arena.x + Math.cos(angle) * 4.8;
        this.flankZ = this.arena.z + Math.sin(angle) * 4.8;
        break;
      }
      case 'warn':
        this.warn(world, 42);
        break;
      case 'dash':
        this.dash(world);
        if (this.phase === 2 && this.charge === 'rush') this.followUp = 'pending';
        break;
      case 'summon':
        this.summon(world);
        break;
      case 'whiteRing':
        this.ring(world, 'white');
        break;
      case 'blackRing':
        this.ring(world, 'black');
        break;
      case 'aim':
        this.crossBeam(world);
        break;
      case 'homing':
        this.homing(world);
        break;
      case 'leap':
        this.leap(world);
        break;
      case 'land':
        this.land(world);
        break;
      case 'warnAgain':
        if (this.followUp === 'pending') this.followUp = 'due';
        break;
      case 'special':
      case 'complete':
      case null:
        break;
    }
  }

  private doubleDash(world: World) {
    const { tick } = world;
    // 방 끝까지 달려가는 1타가 끝나기 전에 2타 조준으로 덮어쓰지 않는다.
    if (this.followUp === 'due' && this.charge === 'idle') {
      this.followUp = 'aimed';
      this.warn(world, 28);
    } else if (this.followUp === 'aimed' && tick === this.warningAt + this.warningLength) {
      this.followUp = 'none';
      this.dash(world);
      world.emit({ type: 'FOLLOWUP_DASH', tick });
    }
    if (this.charge !== 'rush') return;
    this.advanceDash(world, 28);
    if (this.followUp !== 'none' && this.groggyUntil > tick) {
      this.followUp = 'none';
      world.emit({ type: 'FOLLOWUP_CANCELLED', tick });
    }
  }

  private ascend(world: World) {
    const start = this.ascent!;
    const t = Math.min(1, (world.tick - start.tick) / 84);
    this.x = start.x + (this.summit.x - start.x) * t;
    this.z = start.z + (this.summit.z - start.z) * t;
    this.ground = this.initialArena.elevation + 3.2 * t;
    this.lift = 40 * t * (1 - t);
    if (t < 1 || world.fighter.airborne || !this.onSummit(world, world.ground)) return;
    // 이동을 놓쳐도 상층에 양발을 붙인 시점부터 같은 공격 간격을 보장한다.
    this.elevated = true;
    this.ascent = null;
    this.clock = {
      phase: 2,
      since: world.tick,
      polarity: this.polarity,
      nextFlip: world.tick + 900,
    };
  }

  private chapterPattern(world: World, age: number) {
    const chapter = world.field!.layout.stageId;
    if (chapter === 3 && this.phase === 2 && age === 801)
      world.barrage.shock(world, this.x, this.z, this.polarity);
    if (chapter === 5) {
      // 금관왕은 시계판을 건너는 도중에도 중앙으로 검기를 보낸다.
      if (this.phase === 1 ? age === 440 || age === 745 : age === 70 || age === 812)
        this.wave(world);
    } else if (chapter === 6) {
      // 저녁별은 두 번째 섬에 착지한 뒤에만 양옆의 유도탄을 추가한다.
      if ((this.phase === 1 && age === 491) || (this.elevated && (age === 90 || age === 820)))
        this.homing(world);
    }
  }

  private eclipseChain(world: World) {
    const { tick, barrage } = world;
    if (this.extensionAt === null) {
      this.extensionAt = Math.max(tick, this.groggyUntil);
      this.charge = 'idle';
      this.followUp = 'none';
      this.slamAt = -Infinity;
      this.lift = 0;
      for (const drone of this.drones) drone.hp = 0;
      barrage.clear();
    }
    if (tick < this.groggyUntil) {
      this.cue = '';
      this.slamAt = -Infinity;
      this.lift = 0;
      this.charge = 'idle';
      this.followUp = 'none';
      return;
    }
    const age = (tick - this.extensionAt) % 720;
    if (age === 0) {
      this.chain(world, '혼색 드론');
      this.summon(world);
      this.drones[1]!.polarity = this.polarity;
    }
    this.support(world);
    this.cue =
      age < 94
        ? '혼색 드론   ·   교차탄 준비'
        : age >= 510 && age < 558 && tick - this.slamAt < 48
          ? '낙하 지점   ·   지연탄'
          : '';
    if (age === 94) {
      const a = this.aim(world);
      for (const side of [-1, 1]) {
        const x = this.x + side * 4 * Math.cos(a),
          z = this.z + side * 4 * Math.sin(a);
        for (const n of [-1, 0, 1])
          this.shoot(
            world,
            x,
            z,
            Math.atan2(world.x - x, z - world.z) + n * 0.22,
            13,
            9,
            side < 0 ? 'black' : 'white',
          );
      }
      world.emit({ type: 'CROSS_FIRE', tick, polarity: this.polarity });
    }
    if (age === 165) this.warn(world, 45);
    if (age === 210) this.pattern(world, 'dash');
    if (age === 269) this.pattern(world, 'warnAgain');
    this.doubleDash(world);
    if (age === 450) this.leap(world);
    this.arc(tick);
    if (age === 510) this.land(world);
    if (age === 558 && tick - this.slamAt === 48) {
      this.polarity = opposite(this.polarity);
      for (let j = 0; j < 16; j++)
        this.shoot(world, this.slamX, this.slamZ, (j * Math.PI) / 8, 11, 12, this.polarity);
      world.emit({ type: 'VOLLEY', tick, x: this.slamX, z: this.slamZ, polarity: this.polarity });
    }
    if (age > 620) this.approach(this.arena.x, this.arena.z, 9);
  }

  lines: FiringLine[] = [];
  private sequenceAt = 0;
  private reflectAngle = 0;

  private returnFire(w: World, age: number) {
    const previous = this.polarity;
    const tone = (c: Polarity) => (c === 'white' ? '◇ 백' : '△ 흑');
    if (age === 36) {
      const a = this.aim(w);
      for (let j = -4; j <= 4; j++) {
        const heading = a + j * 0.31;
        w.barrage.shots.spawn(
          previous,
          this.x,
          this.ground + hazards.playerHeight,
          this.z,
          Math.sin(heading) * 11,
          0,
          -Math.cos(heading) * 11,
          10,
          0.35,
          510,
          0,
          true,
        );
      }
      w.emit({ type: 'VOLLEY', tick: w.tick, x: this.x, z: this.z, polarity: previous });
    }
    if (age < 240) this.cue = tone(previous) + '  귀환탄  ·  테두리에서 되돌아옵니다';
    if (age === 240) {
      this.lines = [
        { x: this.x, z: this.z, angle: this.aim(w), at: w.tick + 90, color: opposite(previous) },
      ];
    }
    if (age >= 240 && age < 330)
      this.cue = tone(previous) + '  귀환  →  정면 ' + tone(opposite(previous));
    if (age === 330) this.polarity = opposite(previous);
    if (age >= 330 && age < 397) this.cue = '정면 사격  ·  ' + tone(this.polarity);
  }

  private fireLines(w: World) {
    for (const line of this.lines) {
      if (w.tick !== line.at) continue;
      for (const offset of lineOffsets) {
        this.shoot(
          w,
          line.x + offset * Math.cos(line.angle),
          line.z + offset * Math.sin(line.angle),
          line.angle,
          14,
          12,
          line.color,
        );
      }
      w.emit({ type: 'VOLLEY', tick: w.tick, x: line.x, z: line.z, polarity: line.color });
    }
    if (this.lines[0] && w.tick >= this.lines[0].at) this.lines = [];
  }

  private checkFissures(w: World) {
    for (const crack of this.fissures)
      if (w.tick === crack.at && intersectsCrack(crack, w) && w.ground - this.ground < 0.65)
        w.defend({ kind: 'slam', damage: 26 }, this.x - w.x, this.z - w.z);
  }

  private sequence(w: World, stage: KeeperStage) {
    const { tick, barrage } = w;
    if (this.extensionAt === null) {
      this.charge = 'idle';
      this.followUp = 'none';
      this.slamAt = -Infinity;
      this.lift = 0;
      this.fissures = [];
      for (const drone of this.drones) drone.hp = 0;
      barrage.clear();
      this.extensionAt = this.sequenceAt = chainStart(
        stage,
        tick,
        this.groggyUntil,
        w.field!.clockwork?.age ?? 0,
      );
    }
    if (tick - this.sequenceAt >= rulerCycles[stage])
      this.sequenceAt = chainStart(stage, tick, this.groggyUntil, w.field!.clockwork?.age ?? 0);
    const age = tick - this.sequenceAt;
    this.cue = '';
    if (age < 0 || tick < this.groggyUntil) {
      this.charge = 'idle';
      if (tick >= this.groggyUntil) this.approach(this.arena.x, this.arena.z, 7);
      return;
    }
    if (age === 0) {
      this.chain(w, rulerPatterns[stage]);
      if (tick > this.extensionAt && stage !== 2) this.polarity = opposite(this.polarity);
    }
    switch (stage) {
      case 2:
        this.returnFire(w, age);
        break;
      case 3:
        if (age === 0) this.fissures = cracksAt(w, this.aim(w), tick);
        this.cue = riftCue(age);
        this.checkFissures(w);
        if (age === 276) this.wave(w);
        break;
      case 4:
        if (age === 0) this.reflectAngle = this.aim(w);
        this.reflect(w, age === 42 || age === 190);
        this.support(w);
        if (age <= 310)
          this.cue =
            age < 42
              ? '첫 거울  ·  문양 확인'
              : age < 190
                ? '다음 거울  ·  본체 이동'
                : '두 번째 거울  ·  발밑 문양 확인';
        if (age === 302) this.wave(w);
        if (age === 352) for (const d of this.drones) d.hp = 0;
        break;
      case 5: {
        const dial = w.field!.clockwork!;
        if (age === 0) dial.warnReversal(tick);
        if (age < 189)
          this.cue = age < 60 ? '무음  ·  바늘이 곧 반대로 돕니다' : '바늘 역회전  ·  점프';
        if (age === 231) this.wave(w);
        break;
      }
      case 6: {
        if (age === 0) this.lines = crossAt(w, this.aim(w), tick + 84);
        if (age < 84) this.cue = '교차 사격  ·  두 선 밖으로';
        if (age === 152) this.homing(w);
        if (age === 210) this.wave(w);
        break;
      }
    }
    this.fireLines(w);
    const rush = rulerRush[stage];
    if (age === rush - 48) this.warn(w, 48);
    if (age === rush) this.dash(w);
    if (this.charge === 'rush') this.advanceDash(w, 31);
    else if (this.charge === 'idle' && ((stage !== 4 && stage !== 2) || age > rush + 24))
      this.approach(this.arena.x, this.arena.z, 7);
  }

  think(world: World) {
    if (!this.active) return;
    this.moving = false;
    const { tick } = world;
    if (this.ascent) return this.ascend(world);
    const stage = world.field!.layout.stageId;
    if (this.hard && this.phase === 2 && hasChain(stage)) return this.sequence(world, stage);
    if (this.hard && stage === 1 && this.phase === 2 && this.hp <= this.maxHp * 0.3)
      return this.eclipseChain(world);
    const action = eclipseAction(this.clock, tick);
    const completed =
      action === 'complete' ? 'pattern' : action === 'special' ? 'special' : undefined;
    this.clock = advanceEclipse(this.clock, tick, this.hp, this.maxHp, completed);
    const changed = this.phase !== this.clock.phase;
    if (changed) {
      world.barrage.clear();
      this.charge = 'idle';
      this.phase = this.clock.phase;
    }
    if (changed || this.polarity !== this.clock.polarity) {
      this.polarity = this.clock.polarity;
      world.emit({
        type: changed ? 'BOSS_PHASE' : 'BOSS_SWITCH',
        boss: this.kind,
        tick,
        phase: this.phase,
        polarity: this.polarity,
      });
    }
    if (changed && world.field!.layout.stageId === 6) {
      this.ascent = { tick, x: this.x, z: this.z };
      this.slamAt = -Infinity;
      this.followUp = 'none';
      this.groggyUntil = 0;
      for (const drone of this.drones) drone.hp = 0;
      world.releases.clear();
      world.locked = null;
      return;
    }
    if (changed && this.hard && hasChain(stage)) return this.sequence(world, stage);
    if (world.field!.snow) this.reflect(world);
    this.support(world);
    if (tick < this.groggyUntil) {
      this.charge = 'idle';
      this.followUp = 'none';
      this.slamAt = -Infinity;
      this.lift = 0;
      for (const beam of world.barrage.beams) beam.active = false;
      return;
    }
    const x = this.x,
      z = this.z;
    if (world.campaign!.data.stageId === 3) {
      this.checkFissures(world);
      const age = (tick - this.clock.since) % 900;
      if (this.phase === 1 && age === 595) this.leap(world);
      if (this.phase === 1 && age === 655) this.land(world);
    }
    if (!changed && !([3, 4].includes(world.campaign!.data.stageId) && action === 'summon'))
      this.pattern(world, action);
    this.chapterPattern(world, (tick - this.clock.since) % 900);
    this.arc(tick);
    this.move((tick - this.clock.since) % 900);
    this.doubleDash(world);
    const distance = Math.hypot(this.x - x, this.z - z);
    this.moving = distance > 0.01 && this.lift === 0;
    if (this.moving) this.stride += distance;
  }
}
