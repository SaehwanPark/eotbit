import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { World } from '../../simulation/worldRuntime';
import { Controls, control } from '../../simulation/controls';
import { WindMotion } from '../../shell/visuals/windrise/motion';
import { point } from '../../shell/visuals/windrise/heading';
import { roll } from '../../shell/visuals/windrise/stride';
import { fit } from '../../shell/visuals/windrise/fit';
import { sidePoint, sides, study } from '../../shell/visuals/windrise/pose';
import { rest } from '../../shell/visuals/windrise/fitData';

describe('바람마루 새 검사', () => {
  it('양손은 검에 붙고 손목과 전완은 같은 곳에서 만난다', () => {
    for (const name of ['guard', 'sprint', 'low', 'high', 'crown', 'ground'] as const) {
      const p = study(name);
      const { frames, compression, correction } = fit(p);
      expect(compression).toBe(0);
      expect(correction).toBe(0);
      for (const { sign, id } of sides) {
        const hand = frames.get('Hand.' + id)!;
        const wrist = sidePoint(rest.wrist, sign);
        const palm = sidePoint(rest.palm, sign).applyMatrix4(hand);
        const anchor = new Vector3(0, 0, -sign * 0.0825).applyMatrix4(frames.get('Sword')!);
        expect(palm.distanceTo(anchor)).toBeLessThan(0.00001);
        const forearm = wrist.clone().applyMatrix4(frames.get('Forearm.' + id)!);
        expect(forearm.distanceTo(wrist.applyMatrix4(hand))).toBeLessThan(0.00001);
      }
    }
  });
  it('W 보행의 발소리마다 한쪽 밑창이 닿아 있고 지지 중 접지점은 움직이지 않는다', () => {
    let stamp = -1;
    const world = new World(
      0,
      (e) => {
        if (e.type === 'FOOTFALL') stamp = e.tick;
      },
      'field',
    );
    const actor = new WindMotion();
    const input = new Controls();
    actor.step(world);
    input.set(control.forward, true);
    const steps: string[] = [];
    const marks = new Map<string, { x: number; z: number }>();
    while (world.tick < 36) {
      world.advance(input);
      const { pose, face } = actor.step(world);
      for (const side of sides) {
        const shoe = pose.feet[side.slot];
        if (shoe.clearance > 0) {
          marks.delete(side.id);
          continue;
        }
        if (stamp === world.tick) steps.push(side.id);
        const at = point(world, face, new Vector3(shoe.x, shoe.y, 0).sub(roll(shoe, side)));
        const prev = marks.get(side.id);
        if (prev) expect(Math.hypot(at.x - prev.x, at.z - prev.z)).toBeLessThan(0.00001);
        marks.set(side.id, at);
      }
    }
    expect(steps).toEqual(['R', 'L']);
  });
  it('내려치기 전에 착지하면 앞발로 충격을 받고 검끝 방전은 생기지 않는다', () => {
    const world = new World(0, () => {}, 'field');
    const actor = new WindMotion();
    const input = new Controls();
    actor.step(world);
    let plant: Vector3 | undefined;
    const heights: number[] = [];
    for (let i = 1; i <= 50; i++) {
      input.set(control.jump, i === 3);
      input.set(control.attack, i === 38);
      world.advance(input);
      const { pose, face, cooling } = actor.step(world);
      expect(cooling).toBe(false);
      if (
        world.fighter.interruptedPlungeAt > world.tick ||
        world.tick - world.fighter.interruptedPlungeAt > 6
      )
        continue;
      const shoe = pose.feet[1];
      expect(shoe.clearance).toBe(0);
      const at = point(world, face, new Vector3(shoe.x, shoe.y, 0).sub(roll(shoe, sides[1])));
      const next = new Vector3(at.x, at.y, at.z);
      plant ??= next;
      expect(next.distanceTo(plant)).toBeLessThan(0.00001);
      heights.push(pose.seat.z);
    }
    expect(heights).toHaveLength(7);
    expect(Math.min(...heights)).toBeLessThan(heights[0]!);
    expect(Math.min(...heights)).toBeLessThan(heights.at(-1)!);
  });
});
