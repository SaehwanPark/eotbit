import { expect, it } from 'vitest';
import { plainVersion } from '../../domain/progression/journey';
import { Field } from '../../simulation/field/field';
import { grade, inPass, north, south } from '../../shell/visuals/windgap/banks';
import { elevation } from '../../shell/visuals/windgap/join';
import { beyond, debris, obstacles } from '../../shell/visuals/windgap/remains';
import { flags } from '../../shell/visuals/windgap/flags';
import { apron } from '../../shell/visuals/windgap/gravel';
import type { Fragment } from '../../shell/visuals/windgap/remains';
import { FlagBed } from '../../shell/visuals/windgap/roots';

const field = new Field(2026, plainVersion);
it('골짜기의 양 끝은 이웃 격자의 모서리와 만나고 이동 가능한 비탈은 지형 판정을 따른다', () => {
  const { terrain } = field;
  for (const z of [north, south]) {
    const p = elevation(terrain, 23, z, 0.3);
    expect(p.y).toBe(grade(terrain, 23, z));
    expect(p.y + p.shift).toBe(p.y);
  }
  const x = 5.14,
    z = -153;
  expect(terrain.walkable(x, z)).toBe(true);
  expect(grade(terrain, x, z)).toBe(terrain.getTerrainHeight(x, z));
});
it('전장 장애물은 기존 중심과 반지름을 쓰고 새 입석과 높은 파편은 보행 영역을 침범하지 않는다', () => {
  const existing = obstacles(field);
  const local = field.layout.props.filter((p) => inPass(p.z) && !field.traversal.gap(p));
  expect(existing).toHaveLength(local.length);
  for (const [i, { x, z, radius, height, yaw }] of local.entries()) {
    expect(existing[i]).toMatchObject({ x, z, radius, height, yaw });
  }
  const added = debris(field).filter((p) => !existing.some((q) => q.x === p.x && q.z === p.z));
  expect(added.some((p) => p.shape === 'Jamb')).toBe(true);
  for (const p of added) {
    if (
      !beyond(field.terrain, p.x, p.z, p.radius) &&
      p.y + p.height > grade(field.terrain, p.x, p.z) + 0.051
    )
      throw new Error('길 위에 솟은 장식 돌 ' + p.shape);
  }
});
it('깨진 석판 곁에 군락의 가장자리 뿌리가 놓일 만큼 틈을 남긴다', () => {
  const bed = new FlagBed();
  bed.trace([
    { x: -2, z: 0 },
    { x: -1, z: 0 },
    { x: -1, z: 1 },
    { x: -2, z: 1 },
  ]);
  expect(bed.free(-1.1, 0.1, 0.03)).toBe(false);
  expect(bed.free(-0.912, 0.58, 0.11)).toBe(false);
  expect(bed.free(-0.844, 0.58, 0.11)).toBe(true);
});

it('석판에서 떨어진 잔돌은 중앙 원판을 비우고 발밑에 묻혀 있다', () => {
  const bed = new FlagBed();
  const chips: Fragment[] = [];
  const slabs = flags(field.terrain, bed, chips);
  apron(field.terrain, bed, chips);
  expect(chips.length).toBeGreaterThan(0);
  for (const p of chips) {
    const y = grade(field.terrain, p.x, p.z);
    if (!(
      p.y < y &&
      p.y + p.height <= y + 0.034001 &&
      Math.hypot(p.x, p.z + 192) - p.radius > 1.55
    ))
      throw new Error('뜬 조각 또는 원판 안의 잔돌 ' + JSON.stringify(p));
  }
  slabs.dispose();
});
