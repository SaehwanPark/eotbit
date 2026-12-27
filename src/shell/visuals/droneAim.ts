import { MathUtils } from 'three';
import { hazards } from '../../domain/combat/constants';
import type { Polarity } from '../../domain/combat/polarity';
import type { Enemy } from '../../simulation/enemyRuntime';
import { FieldEnemy } from '../../simulation/field/fieldEnemy';
import { FIXED_DT } from '../../simulation/fixedLoop';
import type { GameEvent, World } from '../../simulation/worldRuntime';

const aimTicks = 16;

type Firing = {
  tick: number;
  height: number;
  yaw: number;
  pitch: number;
  polarity: Polarity;
  fanLife: number;
};

// 발사 준비는 공격 순서·사거리에 따라 연장될 수 있다. 실제 반동은 발사 이벤트에만 연결한다.
function preparation(world: World, enemy: Enemy) {
  if (world.tick < enemy.groggyUntil) return;
  if (enemy === world.pattern.enemy) return world.pattern.upcomingVolley(world.tick);
  if (enemy instanceof FieldEnemy) {
    const distance = Math.hypot(world.x - enemy.x, world.z - enemy.z);
    if (distance >= 16 || !Number.isFinite(enemy.volleyReadyAt)) return;
    return { ticks: enemy.volleyReadyAt - world.tick, polarity: enemy.polarity };
  }
  const summon = world.field?.eclipse.drones.find((d) => d === enemy);
  if (!summon) return;
  return { ticks: summon.nextShot - world.tick, polarity: enemy.polarity };
}

export function droneAim(world: World) {
  const firing = new Map<Enemy, Firing>();
  function onEvent(event: GameEvent) {
    if (event.type === 'RESTART') firing.clear();
    if (event.type !== 'VOLLEY') return;
    if (world.field && world.field.layout.stageId !== 1) return;
    const enemy = world.enemies.find((e) => e.hp > 0 && e.x === event.x && e.z === event.z);
    if (!enemy) return;
    // VOLLEY를 보낼 때는 그 부채꼴이 버퍼 끝에 연달아 있고 아직 첫 이동 전이다.
    // 세 발·다섯 발 중 양 끝의 다른 속성과 경사를 평균에 섞지 않는다.
    const shots = world.barrage.shots;
    let first = shots.count;
    while (
      first > 0 &&
      shots.x[first - 1] === Math.fround(event.x) &&
      shots.z[first - 1] === Math.fround(event.z)
    )
      first--;
    if (first === shots.count) return;
    const index = (first + shots.count) >> 1;
    const vx = shots.vx[index]!,
      vz = shots.vz[index]!;
    firing.set(enemy, {
      tick: event.tick,
      height: shots.y[index]!,
      yaw: Math.atan2(vx, vz),
      pitch: -Math.atan2(shots.vy[index]!, Math.hypot(vx, vz)),
      polarity: event.polarity,
      fanLife: enemy === world.pattern.enemy && shots.count - first > 1 ? shots.life[index]! : 0,
    });
  }

  function fanTravel(index: number) {
    const fired = firing.get(world.pattern.enemy);
    if (!fired?.fanLife) return 0;
    // 발사 틱부터 이동한다. 피격 뒤 풀의 마지막 탄이 빈 슬롯으로 옮겨도 수명은 함께 옮겨진다.
    const steps = world.tick - fired.tick + 1;
    if (world.barrage.shots.life[index] !== fired.fanLife - steps) return 0;
    return steps * hazards.projectileSpeed * FIXED_DT;
  }

  function sample(enemy: Enemy) {
    const { tick } = world;
    const fired = firing.get(enemy);
    const age = fired ? tick - fired.tick : Infinity;
    const ready = preparation(world, enemy);
    const beam = world.barrage.beams.find((b) => b.active && b.x === enemy.x && b.z === enemy.z);
    const rest = age < 0 ? 0 : 1 - MathUtils.smoothstep(age, 1, 12);
    const focus = beam
      ? 1
      : Math.max(rest, ready ? 1 - MathUtils.smoothstep(ready.ticks, 0, aimTicks) : 0);
    const dx = (beam?.endX ?? world.x) - enemy.x,
      dz = (beam?.endZ ?? world.z) - enemy.z;
    const summoned = !!world.field && !(enemy instanceof FieldEnemy);
    const base = summoned ? enemy.heightAt(tick) : enemy.ground + hazards.playerHeight;
    const dy = beam
      ? beam.endGround - beam.ground
      : world.field
        ? world.ground + hazards.playerHeight - base
        : 0;
    const release = fired && age >= 0 && age < 2 ? fired : undefined;
    const height = release?.height ?? base;
    const yaw = release?.yaw ?? Math.atan2(dx, dz);
    const pitch = release?.pitch ?? -Math.atan2(dy, Math.max(summoned ? 1 : 2, Math.hypot(dx, dz)));
    const color =
      beam?.color ?? (rest && fired ? fired.polarity : (ready?.polarity ?? enemy.polarity));
    const recoil = age >= 0 && age < 10 ? Math.sin((age / 10) * Math.PI) : 0;
    const fan =
      !beam && ready && 'fan' in ready && ready.ticks > 0 && ready.ticks < aimTicks ? ready.fan : 0;
    const charge = fan ? MathUtils.smoothstep(focus, 0, 0.36) : 0;
    return { height, yaw, pitch, focus, recoil, color, fan, charge };
  }
  return { onEvent, sample, fanTravel };
}
