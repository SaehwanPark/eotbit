import { contactTicks, parryTicks } from '../../simulation/charge';
import { HZ } from '../../simulation/fixedLoop';
import { hazards } from '../../domain/combat/constants';
import { type PerspectiveCamera, Vector3 } from 'three';
import type { Polarity } from '../../domain/combat/polarity';
import type { Enemy } from '../../simulation/enemyRuntime';
import type { World } from '../../simulation/worldRuntime';

const sectors = 12;
type Signal = 'white' | 'black' | 'beam-white' | 'beam-black' | 'charge' | 'parry' | 'refuge';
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

  private charge(world: World, enemy: Enemy, angle: number, launch: number, fieldEnemy = false) {
    if (enemy.hp <= 0 || world.view.contains(enemy.x, enemy.heightAt(world.tick), enemy.z)) return;
    const x = enemy.x - world.x,
      z = enemy.z - world.z;
    const left = contactTicks(world, enemy, angle, launch - world.tick, fieldEnemy);
    if (Number.isFinite(left))
      this.mark(x, z, left <= parryTicks ? 'parry' : 'charge', 4 + 1 / left);
  }

  update(world: World) {
    this.rank.fill(0);
    this.signals.fill(null);
    if (world.fighter.hp <= 0 || world.campaign?.menu || world.campaign?.data.ending) return;
    this.sin = Math.sin(world.yaw);
    this.cos = Math.cos(world.yaw);
    const { shots, beams } = world.barrage;
    for (const o of world.barrage.counters.pending) {
      if (!world.view.contains(o.x, o.y, o.z))
        this.mark(o.x - world.x, o.z - world.z, o.polarity, 2.1 + 1 / (1 + o.due - world.tick));
    }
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
        this.charge(world, pattern.enemy, pattern.angle, pattern.warningAt + 30);
      return;
    }
    const twins = field.twins;
    if (twins?.active && (twins.swapping || twins.swapped)) {
      const beam = twins.swapping ? twins : twins.partner,
        rush = twins.swapping ? twins.partner : twins;
      if (!world.view.contains(beam.x, beam.ground + 3.85, beam.z))
        this.mark(beam.x - world.x, beam.z - world.z, beamSignal[beam.polarity], 2);
      if (!world.view.contains(rush.x, rush.ground + 3.85, rush.z))
        this.mark(rush.x - world.x, rush.z - world.z, 'charge', 2.2);
    }
    const refuge = field.monolith.refuge;
    if (
      field.monolith.active &&
      refuge &&
      !world.view.contains(refuge.x, refuge.ground + 0.4, refuge.z)
    )
      this.mark(refuge.x - world.x, refuge.z - world.z, 'refuge', 0.5);
    if (field.boss && field.boss.charge !== 'idle')
      this.charge(
        world,
        field.boss,
        field.boss.angle,
        field.boss.warningAt + field.boss.warningLength,
      );
    for (const enemy of field.enemies)
      if (enemy.mode === 'warning' || enemy.mode === 'rush')
        this.charge(world, enemy, enemy.angle, enemy.warningAt + 36, true);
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
  const twins = world.field?.twins;
  function label(role: string, title: string) {
    const tag = document.createElement('span');
    tag.hidden = true;
    tag.className = 'twin-role ' + role;
    tag.textContent = title;
    hud.append(tag);
    return tag;
  }
  const labels = twins ? [label('beam', 'Ⅱ  빔'), label('rush', '»  돌격')] : [];
  // 시점이 좁아지거나 몸이 바뀌어도 두 역할을 같은 자리에 읽을 수 있게 한다.
  function roles(camera: PerspectiveCamera) {
    if (!twins) return;
    const show = twins.active && (twins.swapping || twins.swapped) && world.fighter.hp > 0;
    let firstX = 0,
      firstY = 0;
    for (const [i, tag] of labels.entries()) {
      tag.hidden = !show;
      if (!show) continue;
      const source = twins.swapping === (i === 0) ? twins : twins.partner;
      point.set(source.x, source.ground + 3.45, source.z).project(camera);
      const behind = point.z > 1;
      const x = Math.max(7, Math.min(93, (1 + point.x * (behind ? -1 : 1)) * 50));
      let y = behind ? 73 : Math.max(18, Math.min(71, (1 - point.y) * 50));
      if (i && Math.abs(x - firstX) < 14 && Math.abs(y - firstY) < 8)
        y = firstY + (firstY < 60 ? 9 : -9);
      firstX = x;
      firstY = y;
      tag.style.left = x + '%';
      tag.style.top = y + '%';
    }
  }
  let last = -1;
  return (camera: PerspectiveCamera) => {
    if (last === world.tick) return;
    last = world.tick;
    roles(camera);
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
      const style = signal === 'parry' ? 'charge parry' : signal;
      if (marker.className !== style) marker.className = style;
    }
    if (!visible) return;
    point.set(world.x, world.ground + 1.1, world.z).project(camera);
    // 후방 표식을 발밑의 전환 안내 위에 둔다. 근접 고정에서 크게 내려다볼 때도 겹치지 않는다.
    const top = Math.max(28, Math.min(world.field?.boss ? 56 : 60, (1 - point.y) * 50));
    anchor.style.transform = 'translate(' + (1 + point.x) * 50 + 'vw,' + top + 'dvh)';
  };
}
