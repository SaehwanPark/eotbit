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
  expect(end.z).toBeCloseTo(world.z - 1.1);
  expect(end.x - world.x).toBeGreaterThan(0.7);
  expect(end.y).toBeGreaterThan(world.ground + 1);
});

it('검이 돌아가면 빔 접점도 검의 오른쪽에서 함께 돈다', () => {
  const world = new World(2026, () => {});
  const beam = world.barrage.beams[0]!;
  beam.blocked = true;
  world.barrage.absorbedAt = world.tick;
  world.facing = Math.PI / 2;
  const point = beamEndpoint(new Vector3(), world, beam);
  expect(point.x - world.x).toBeCloseTo(0.92);
  expect(point.z - world.z).toBeCloseTo(0.84);
  world.tick += 12;
  beamEndpoint(point, world, beam);
  expect(point.x - world.x).toBeCloseTo(1.1);
});
