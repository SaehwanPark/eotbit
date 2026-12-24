import { Group, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { control } from '../../simulation/controls';
import { room } from '../simulation/room';
import { carry } from '../../shell/visuals/carry';
import { fitGrip, gripSpacing, shoulderWidth, shoulderHeight } from '../../shell/visuals/grip';

it('자유·고정 질주 한 주기 동안 양손은 망토 앞에 두고 검을 오른쪽 바깥에 세운다', () => {
  const { world } = room();
  const body = new Group(),
    blade = new Group();
  const gait = world.gait;
  gait.weight = gait.run = 1;
  for (const locked of [0, 1]) {
    gait.lockedPose = locked;
    for (let n = 0; n < 36; n++) {
      gait.phase = n / 36;
      body.rotation.set(-0.33, 0.22 * gait.swing, 0, 'YXZ');
      carry(world, body, blade, 0);
      fitGrip(blade);
      const axis = new Vector3(0, 1, 0).applyQuaternion(blade.quaternion);
      const left = blade.position.clone().addScaledVector(axis, -gripSpacing);
      for (const [side, hand] of [
        [1, blade.position],
        [-1, left],
      ] as const) {
        expect(hand.z).toBeLessThan(-0.25);
        expect(hand.distanceTo(new Vector3(side * shoulderWidth, shoulderHeight, 0))).toBeLessThan(
          0.645,
        );
      }
      axis.applyQuaternion(body.quaternion);
      const degrees = (Math.acos(axis.y) * 180) / Math.PI;
      expect(degrees).toBeGreaterThan(30);
      expect(degrees).toBeLessThan(45);
      expect(axis.x).toBeGreaterThan(0.44);
    }
  }
});

it('실제로 질주하다 멈출 때만 한 번 제동하고 대신 막거나 베면 입력한 틱에 시작한다', () => {
  for (const next of [null, control.guard, control.attack]) {
    const { world, input, run, fighter, tap } = room(5);
    input.set(control.forward, true);
    run(4);
    input.clear();
    run();
    expect(world.gait.brakedAt).toBeLessThan(0);
    input.set(control.forward, true);
    input.set(control.dodge, true);
    run(33);
    expect(fighter.sprinting && world.moving).toBe(true);
    input.clear();
    if (next) tap(next);
    run();
    const stopped = world.tick;
    expect(fighter.action.kind).toBe(
      next === null ? 'LOCOMOTION' : next === control.guard ? 'GUARD' : 'ATTACK',
    );
    if (next) expect(fighter.age).toBe(0);
    run(9);
    expect(world.gait.brakedAt).toBe(next ? -Infinity : stopped);
  }
});
