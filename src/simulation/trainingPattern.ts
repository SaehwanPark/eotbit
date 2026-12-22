import { hazards } from '../domain/combat/constants';
import type { Enemy } from './enemyRuntime';
import type { World } from './worldRuntime';
import { FIXED_DT, HZ } from './fixedLoop';
import { segmentHitsSphere } from './collisionSweep';

type Charge = 'idle' | 'warning' | 'rush' | 'return';

export class TrainingPattern {
  private firstTick: number | null = null;
  private rushUntil = 0;
  private readonly homeX: number;
  private readonly homeZ: number;
  charge: Charge = 'idle';
  angle = 0;
  warningAt = 0;

  constructor(readonly enemy: Enemy) {
    this.homeX = enemy.x;
    this.homeZ = enemy.z;
  }

  reset() {
    this.firstTick = null;
    this.charge = 'idle';
    this.enemy.x = this.homeX;
    this.enemy.z = this.homeZ;
  }

  start(tick: number) {
    this.firstTick ??= tick;
  }

  private rush(world: World) {
    const enemy = this.enemy;
    const dx = enemy.x - world.x,
      dz = enemy.z - world.z;
    const speed = hazards.chargeSpeed * FIXED_DT;
    const x = enemy.x + speed * Math.sin(this.angle),
      z = enemy.z - speed * Math.cos(this.angle);
    if (
      segmentHitsSphere(
        dx,
        0,
        dz,
        x - world.x,
        0,
        z - world.z,
        hazards.chargeRadius + hazards.playerRadius,
      )
    ) {
      const impact = world.fighter.defend(
        {
          kind: 'charge',
          enemyId: enemy.id,
          damage: hazards.chargeDamage,
        },
        world.inFront(dx, dz),
      );
      if (impact.type === 'ENEMY_PARRIED')
        enemy.groggyUntil = world.tick + Math.round(impact.groggy * HZ);
      this.charge = 'return';
      return;
    }
    if (world.tick >= this.rushUntil || Math.hypot(x, z) > 12.8) {
      this.charge = 'return';
      return;
    }
    enemy.x = x;
    enemy.z = z;
  }

  private returnHome() {
    const dx = this.homeX - this.enemy.x,
      dz = this.homeZ - this.enemy.z;
    const distance = Math.hypot(dx, dz);
    const step = 6 * FIXED_DT;
    if (distance <= step) {
      this.enemy.x = this.homeX;
      this.enemy.z = this.homeZ;
      this.charge = 'idle';
    } else {
      this.enemy.x += (dx * step) / distance;
      this.enemy.z += (dz * step) / distance;
    }
  }

  update(world: World) {
    const { enemy, firstTick } = this;
    const { tick, barrage } = world;
    if (enemy.hp <= 0) {
      for (const beam of barrage.beams) beam.active = false;
      this.reset();
      return;
    }
    if (firstTick === null) return;
    if (tick < enemy.groggyUntil) {
      for (const beam of barrage.beams) beam.active = false;
      if (this.charge !== 'idle') this.charge = 'return';
      return;
    }
    if (this.charge === 'rush') return this.rush(world);
    if (this.charge === 'return') this.returnHome();

    // 첫 입력을 1틱으로 보며 마지막 0.5초 빔 위로 돌격 전조가 겹친다.
    const phase = ((tick - firstTick) % 600) + 1;
    const { x, z } = enemy;
    const aim = Math.atan2(world.x - x, z - world.z);
    switch (phase) {
      case 90:
        barrage.volley(world, x, z, aim, 'white');
        break;
      case 102:
        barrage.volley(world, x, z, aim, 'white', 0);
        break;
      case 168:
        barrage.volley(world, x, z, aim, 'black');
        break;
      case 240:
        barrage.beams[0]?.aim(world, x, z, aim, 'white', 90);
        break;
      case 366:
        this.charge = 'warning';
        this.angle = aim;
        this.warningAt = tick;
        world.emit({ type: 'CHARGE_WARNING', x, z, tick });
        break;
      case 396:
        if (this.charge !== 'warning') break;
        this.charge = 'rush';
        this.rushUntil = tick + 50;
        world.emit({ type: 'CHARGE_START', tick });
        this.rush(world);
        break;
    }
  }
}
