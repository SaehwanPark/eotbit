import { expect, it } from 'vitest';
import { Vector3 } from 'three';
import { promptFor } from '../../shell/ui/hud';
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

it('빔 접촉이 끝나면 지속 흡수 문구를 내려 비석 등 다음 안내가 다시 보인다', () => {
  const world = new World(2026, () => {}, 'field');
  const { fighter, barrage } = world;
  world.tick = 120;
  const rested = promptFor(world);
  expect(rested).toContain('비석');
  fighter.lastDefense = 'ABSORB_BEAM';
  fighter.defenseAt = world.tick;
  barrage.absorbing = true;
  expect(promptFor(world)).toBe('빔 흡수');
  barrage.absorbing = false;
  expect(promptFor(world)).toBe(rested);
  fighter.perfectBeamAt = world.tick;
  expect(promptFor(world)).toBe('빔 완벽 흡수');
  world.tick += 24;
  expect(promptFor(world)).toBe(rested);
  world.tick += 21;
  expect(promptFor(world)).toBe(rested);
});
