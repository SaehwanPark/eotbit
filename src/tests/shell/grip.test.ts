import { expect, it } from 'vitest';
import { Group, Vector3 } from 'three';
import { fitGrip, gripSpacing, shoulderHeight, shoulderWidth } from '../../shell/visuals/grip';

it('검 방향을 유지한 채 양 손목이 각각 팔 길이 안에서 손잡이를 잡는다', () => {
  const blade = new Group();
  const right = new Vector3(shoulderWidth, shoulderHeight, 0);
  const left = new Vector3(-shoulderWidth, shoulderHeight, 0);
  for (let i = 0; i < 180; i++) {
    blade.position.set(0.5 * Math.sin(i), 1.25 + 0.68 * Math.cos(i), -0.64);
    blade.rotation.set(i * 0.41, i * 0.19, i * 0.75);
    const axis = new Vector3(0, 1, 0).applyQuaternion(blade.quaternion);
    fitGrip(blade);
    expect(blade.position.distanceTo(right)).toBeLessThanOrEqual(0.65);
    const hand = blade.position.clone().addScaledVector(axis, -gripSpacing);
    expect(hand.distanceTo(left)).toBeLessThanOrEqual(0.65);
    const before = blade.position.clone();
    fitGrip(blade);
    expect(before.distanceTo(blade.position)).toBeLessThan(1e-7);
  }
});
