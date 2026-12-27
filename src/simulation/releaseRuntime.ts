import { planBarrage, type VisibleTarget } from '../domain/combat/barragePlan';
import { offense, release } from '../domain/combat/constants';
import { damageScale, opposite, type Polarity } from '../domain/combat/polarity';
import { beginRelease, type Release } from '../domain/combat/release';
import { riftZone } from '../domain/world/rift';
import { segmentHitsSphere } from './collisionSweep';
import type { Enemy } from './enemyRuntime';
import { FieldEnemy } from './field/fieldEnemy';
import { HZ } from './fixedLoop';
import { ProjectilePool } from './projectilePool';
import type { World } from './worldRuntime';

const flightTicks = Math.round(2.5 * HZ);
const shotCapacity = 32 * Math.ceil(flightTicks / Math.round(release.barrageCast * HZ));

function inEncounter(world: World, enemy: Enemy) {
  const { field } = world;
  if (!field) return true;
  if (field.boss) {
    return (
      enemy === field.boss ||
      enemy === field.twins?.partner ||
      (field.boss === field.eclipse && field.eclipse.drones.some((d) => d === enemy))
    );
  }
  if (!(enemy instanceof FieldEnemy)) return false;
  if (field.rift && riftZone(enemy.spawn.site) !== field.rift.zone) return false;
  return enemy.spawn.site === field.current || (enemy.mode !== 'idle' && enemy.mode !== 'return');
}

function selectTargets(world: World) {
  const visible = { white: false, black: false };
  const targets: VisibleTarget[] = [];
  let locked = null;
  for (const enemy of world.enemies) {
    if (enemy.hp <= 0 || !inEncounter(world, enemy)) continue;
    const dx = enemy.x - world.x,
      dz = enemy.z - world.z;
    if (world.locked === enemy) locked = enemy.polarity;
    visible[enemy.polarity] = true;
    targets.push({
      id: enemy.id,
      hp: enemy.hp,
      polarity: enemy.polarity,
      distanceSquared: dx * dx + dz * dz,
    });
  }
  return { targets, view: { locked, visible, combo: world.rewards.combo } };
}

interface CastState {
  color: Polarity;
  dawn: boolean;
  absorbed: boolean;
}

export class Releases {
  // 유도탄 여러 발과 겹쳐 발동한 다음 해방이 보상 상태를 공유하지 않게 한다.
  private readonly origins = Array<CastState | null>(shotCapacity).fill(null);
  private current: CastState | null = null;
  private register(w: World, target: Enemy, state: CastState | null) {
    if (!state) return false;
    if (state.dawn) {
      w.fighter.storeCharge(opposite(state.color), 10);
      state.dawn = false;
    }
    const night = w.field?.night;
    if (night && night === target && night.release(state.color, w.tick)) state.absorbed = true;
    return state.absorbed;
  }

  readonly shots = new ProjectilePool(shotCapacity);
  private readonly tracking = Array<Enemy | null>(shotCapacity).fill(null);
  private readonly multiplier = new Float64Array(shotCapacity);

  clear() {
    this.shots.count = 0;
    this.tracking.fill(null);
    this.origins.fill(null);
    this.current = null;
  }

  private launch(
    world: World,
    cast: Extract<Release, { type: 'FIRE_HOMING_BARRAGE' }>,
    visible: VisibleTarget[],
  ) {
    const { homing, oppositeBonus } = world.fighter.stats;
    const ids = planBarrage(cast, visible, homing, oppositeBonus, world.fighter.oppositeMultiplier);
    const { castPolarity, preferredColor } = cast;
    const { shots } = this;
    // 표적이 적을 때도 유효탄을 중앙에 놓고 남는 탄은 바깥으로 흘린다.
    const assigned = ids.filter((id) => id !== null).length;
    const half = (assigned - 1) / 2;
    for (let i = 0; i < ids.length; i++) {
      const target = world.enemies.find((enemy) => enemy.id === ids[i]) ?? null;
      const slot = target
        ? i - half
        : (i % 2 ? 1 : -1) * (half + 1 + Math.floor((i - assigned) / 2));
      const arc = world.facing + slot * 0.48;
      this.origins[shots.count] = this.current;
      this.tracking[shots.count] = target;
      this.multiplier[shots.count] = world.fighter.oppositeMultiplier;
      shots.spawn(
        castPolarity,
        world.x,
        world.ground + 1.15,
        world.z,
        Math.sin(arc) * 14,
        4 + (i % 3),
        -Math.cos(arc) * 14,
        cast.power * release.projectilePower * homing,
        0.19,
        target ? flightTicks : 16,
      );
    }
    world.emit({ type: cast.type, tick: world.tick, castPolarity, preferredColor, targets: ids });
  }

  cast(world: World, kind: 'ranged' | 'melee') {
    const { fighter } = world;
    const { view, targets } = selectTargets(world);
    const cast = beginRelease(
      fighter.snapshot(),
      fighter.polarity,
      fighter.gauge,
      kind === 'ranged' ? { kind, view } : { kind },
      fighter.build.split,
    );
    if (!cast) return;
    const angle = world.locked ? world.facing : world.yaw;
    world.facing = angle;
    this.current = {
      color: cast.castPolarity,
      dawn: fighter.build.cores[cast.castPolarity] === 'dawn',
      absorbed: false,
    };
    fighter.cast(cast, angle, kind === 'melee' ? world.locked : null);
    if (cast.type === 'FIRE_HOMING_BARRAGE') this.launch(world, cast, targets);
    else world.emit({ type: 'SLASH', tick: world.tick, castPolarity: cast.castPolarity });
  }

  private guide(i: number, enemy: Enemy, height: number) {
    const p = this.shots;
    const dx = enemy.x - p.x[i]!,
      dy = height - p.y[i]!,
      dz = enemy.z - p.z[i]!;
    const factor = release.projectileSpeed / Math.max(0.001, Math.hypot(dx, dy, dz));
    const turn = Math.min(1, (flightTicks + 1 - p.life[i]!) * 0.064);
    p.vx[i] = p.vx[i]! * (1 - turn) + dx * factor * turn;
    p.vy[i] = p.vy[i]! * (1 - turn) + dy * factor * turn;
    p.vz[i] = p.vz[i]! * (1 - turn) + dz * factor * turn;
  }

  private fly(world: World) {
    const p = this.shots;
    // 유도탄은 이미 예약한 대상에만 충돌한다. 대상이 먼저 죽으면 추가 처치 없이 소멸한다.
    for (let i = 0; i < p.count;) {
      const target = this.tracking[i];
      const height = target?.heightAt(world.tick) ?? 0;
      if (target && target.hp > 0) this.guide(i, target, height);
      p.move(i);
      if (
        target &&
        target.hp > 0 &&
        segmentHitsSphere(
          p.prevX[i]! - target.x,
          p.prevY[i]! - height,
          p.prevZ[i]! - target.z,
          p.x[i]! - target.x,
          p.y[i]! - height,
          p.z[i]! - target.z,
          p.radius[i]! + 0.5,
        )
      ) {
        const castPolarity = p.black[i] ? 'black' : 'white';
        const damage = this.register(world, target, this.origins[i] ?? null)
          ? 0
          : p.damage[i]! *
            damageScale(
              castPolarity,
              target.polarity,
              world.fighter.stats.oppositeBonus,
              this.multiplier[i],
            );
        world.emit({
          tick: world.tick,
          type: 'HOMING_HIT',
          ...target.contact(world.tick, damage, castPolarity, p.vx[i]!, p.vz[i]!, 0.08),
        });
      } else if (p.life[i] && (!target || target.hp > 0)) {
        i++;
        continue;
      }
      p.remove(i);
      this.origins[i] = this.origins[p.count] ?? null;
      this.origins[p.count] = null;
      this.tracking[i] = this.tracking[p.count] ?? null;
      this.multiplier[i] = this.multiplier[p.count]!;
      this.tracking[p.count] = null;
    }
  }

  private slash(world: World) {
    const { fighter, tick } = world;
    const { action } = fighter;
    if (action.kind !== 'RELEASE_MELEE' || tick < action.activeAt) return;
    if (tick === action.recoveryAt && !action.hit) world.emit({ type: 'SLASH_MISSED', tick });
    if (tick >= action.recoveryAt) return;
    const phase = (tick - action.activeAt) / (action.recoveryAt - action.activeAt - 1);
    const angle = action.angle + (phase * 2 - 1) * release.slashHalfAngle;
    const tipX = Math.sin(angle) * release.slashReach;
    const tipZ = -Math.cos(angle) * release.slashReach;
    const candidates = action.target ? [action.target] : world.enemies;
    for (const enemy of candidates) {
      if (enemy.hp <= 0 || enemy.lastSwing === fighter.started) continue;
      const x = world.x - enemy.x,
        z = world.z - enemy.z;
      if (!action.target) {
        if (enemy.lift > 1.5) continue;
        if (!segmentHitsSphere(x, 0, z, x + tipX, 0, z + tipZ, release.slashRadius)) continue;
        if (
          world.field &&
          (Math.abs(enemy.ground - world.ground) > 1.8 ||
            !world.field.traversal.clear(world, enemy))
        )
          continue;
      }
      enemy.lastSwing = fighter.started;
      const first = !action.hit;
      action.hit = true;
      action.end = action.recoveryAt + Math.round(release.hitRecovery * HZ);
      const { castPolarity } = action;
      const damage = this.register(world, enemy, this.current)
        ? 0
        : release.projectilePower *
          offense.barrageSize *
          action.power *
          fighter.stats.melee *
          damageScale(castPolarity, enemy.polarity, fighter.stats.oppositeBonus, action.multiplier);
      const contact = enemy.contact(tick, damage, castPolarity, -x, -z, 0.4);
      // 처치한 틱에 고정이 풀리고 훈련장의 적은 원위치로 돌아간다.
      // 칼날이 닿은 면과 파편이 생길 중심을 그 전에 함께 남긴다.
      if (first && action.target) {
        const center = { x: enemy.x, z: enemy.z };
        fighter.strike = { tick, x: contact.x, y: contact.y, z: contact.z, center };
      }
      world.emit({ type: 'SLASH_HIT', tick, first, ...contact });
      if (enemy.hp === 0) continue;
      enemy.poise -=
        release.poiseDamage * fighter.stats.poise * (action.power / offense.meleePower);
      if (enemy.poise <= 0) {
        enemy.groggyUntil = Math.max(enemy.groggyUntil, tick + Math.round(release.stagger * HZ));
        enemy.poise = enemy.maxPoise;
      }
    }
  }

  update(world: World) {
    this.fly(world);
    this.slash(world);
  }
}
