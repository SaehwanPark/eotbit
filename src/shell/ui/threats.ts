import { HZ } from '../../simulation/fixedLoop';
import { hazards } from '../../domain/combat/constants';
import { type PerspectiveCamera, Vector3 } from 'three';
import type { Polarity } from '../../domain/combat/polarity';
import type { Enemy } from '../../simulation/enemyRuntime';
import type { World } from '../../simulation/worldRuntime';

const sectors = 12;
type Signal = 'white' | 'black' | 'beam-white' | 'beam-black' | 'charge';
const beamSignal: Record<Polarity, Signal> = { white: 'beam-white', black: 'beam-black' };

export class ThreatCompass {
  readonly signals: (Signal | null)[] = new Array<Signal | null>(sectors).fill(null);
  private readonly rank = new Float32Array(sectors);
  private sin = 0;
  private cos = 1;

  private mark(dx: number, dz: number, signal: Signal, priority: number) {
    const angle = Math.atan2(dx * this.cos + dz * this.sin, dx * this.sin - dz * this.cos);
    const sector = (sectors + Math.round((angle * sectors) / (2 * Math.PI))) % sectors;
    if (priority <= this.rank[sector]!) return;
    this.rank[sector] = priority;
    this.signals[sector] = signal;
  }

  private charge(world: World, enemy: Enemy, angle: number) {
    if (enemy.hp <= 0 || world.view.contains(enemy.x, enemy.heightAt(world.tick), enemy.z)) return;
    const x = enemy.x - world.x,
      z = enemy.z - world.z;
    if (x * Math.sin(angle) - z * Math.cos(angle) > 0) return;
    if (Math.abs(x * Math.cos(angle) + z * Math.sin(angle)) <= 3.5) this.mark(x, z, 'charge', 4);
  }

  update(world: World) {
    this.rank.fill(0);
    this.signals.fill(null);
    if (world.fighter.hp <= 0 || world.campaign?.menu || world.campaign?.data.ending) return;
    this.sin = Math.sin(world.yaw);
    this.cos = Math.cos(world.yaw);
    const { shots, beams } = world.barrage;
    // 가까운 미래에 검사 옆을 지날 탄만 표시한다. 같은 방향에서는 돌격과 빔이 우선이다.
    for (let i = 0; i < shots.count; i++) {
      const x = shots.x[i]!,
        y = shots.y[i]!,
        z = shots.z[i]!;
      const dx = x - world.x,
        dz = z - world.z;
      const vx = shots.vx[i]!,
        vz = shots.vz[i]!;
      const closing = -(dx * vx + dz * vz);
      if (closing <= 0) continue;
      const speed2 = vx * vx + vz * vz;
      const t = closing / speed2;
      if (t > 1.38 || t * HZ > shots.life[i]! || world.view.contains(x, y, z)) continue;
      const margin = shots.steering[i] ? 6 : 2.25;
      if ((dx + vx * t) ** 2 + (dz + vz * t) ** 2 > margin * margin) continue;
      if (Math.abs(y - world.ground + shots.vy[i]! * t - hazards.playerHeight) > 1.6) continue;
      this.mark(dx, dz, shots.black[i] ? 'black' : 'white', 2 - t);
    }
    for (const beam of beams) {
      if (!beam.active || world.view.contains(beam.x, beam.ground + hazards.playerHeight, beam.z))
        continue;
      const dx = beam.x - world.x,
        dz = beam.z - world.z;
      const vx = beam.endX - beam.x,
        vz = beam.endZ - beam.z;
      const t = Math.max(0, Math.min(1, -(dx * vx + dz * vz) / (vx * vx + vz * vz)));
      if ((dx + t * vx) ** 2 + (dz + t * vz) ** 2 < 9) this.mark(dx, dz, beamSignal[beam.color], 3);
    }
    const { field, pattern } = world;
    if (!field) {
      if (pattern.charge === 'warning' || pattern.charge === 'rush')
        this.charge(world, pattern.enemy, pattern.angle);
      return;
    }
    if (field.boss && field.boss.charge !== 'idle')
      this.charge(world, field.boss, field.boss.angle);
    for (const enemy of field.enemies)
      if (enemy.mode === 'warning' || enemy.mode === 'rush') this.charge(world, enemy, enemy.angle);
  }
}

export function threatMarkers(hud: HTMLElement, world: World) {
  const compass = new ThreatCompass();
  const point = new Vector3();
  const anchor = document.createElement('div');
  anchor.className = 'threats';
  hud.append(anchor);
  const markers = Array.from({ length: sectors }, (_, i) => {
    const arc = document.createElement('i');
    arc.style.transform = 'rotate(' + (i * 360) / sectors + 'deg)';
    arc.hidden = true;
    anchor.append(arc);
    return arc;
  });
  let last = -1;
  return (camera: PerspectiveCamera) => {
    if (last === world.tick) return;
    last = world.tick;
    compass.update(world);
    let visible = false;
    for (let i = 0; i < sectors; i++) {
      const signal = compass.signals[i],
        marker = markers[i]!;
      if (!signal) {
        if (!marker.hidden) marker.hidden = true;
        continue;
      }
      visible = true;
      if (marker.hidden) marker.hidden = false;
      if (marker.className !== signal) marker.className = signal;
    }
    if (!visible) return;
    point.set(world.x, world.ground + 1.1, world.z).project(camera);
    const top = Math.max(28, Math.min(64, (1 - point.y) * 50));
    anchor.style.transform = 'translate(' + (1 + point.x) * 50 + 'vw,' + top + 'dvh)';
  };
}
