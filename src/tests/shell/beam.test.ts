import { expect, it } from 'vitest';
import { Vector3 } from 'three';
import { hazards } from '../../domain/combat/constants';
import { World } from '../../simulation/worldRuntime';
import { beamEndpoint, beamRadiusAt } from '../../shell/visuals/beam';

it('빔 경고의 마지막 틱과 공격의 첫 틱은 서로 다른 반경을 쓴다', () => {
  const world = new World(2026, () => {});
  const beam = world.barrage.beams[0]!;
  beam.aim(world, 0, -5, Math.PI, 'black', 90);
  expect(beamRadiusAt(beam.firesAt - 1, beam.firesAt)).toBe(0.05);
  expect(beamRadiusAt(beam.firesAt, beam.firesAt)).toBe(hazards.beamRadius);
  const end = new Vector3();
  beamEndpoint(end, world, beam);
  expect(end.z).toBeCloseTo(25);
  beam.blocked = true;
  beamEndpoint(end, world, beam);
  expect(end.z).toBeCloseTo(world.z - 0.92);
  expect(end.y).toBeGreaterThan(world.ground + 1);
});
