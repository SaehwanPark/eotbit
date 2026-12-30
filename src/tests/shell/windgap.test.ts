import { readFile } from 'node:fs/promises';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { part } from '../../shell/visuals/model';
import { modelFiles } from '../../shell/visuals/modelCatalog';
import { hangingMantle } from '../../shell/visuals/windgap/mantle';
import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { plainVersion } from '../../domain/progression/journey';
import { Field } from '../../simulation/field/field';
import {
  dial,
  stepRadius,
  plinth,
  grade,
  inPass,
  north,
  south,
  viewOfPass,
  paving,
} from '../../shell/visuals/windgap/banks';
import { elevation } from '../../shell/visuals/windgap/join';
import { beyond, debris, obstacles } from '../../shell/visuals/windgap/remains';
import { flags } from '../../shell/visuals/windgap/flags';
import { apron } from '../../shell/visuals/windgap/gravel';
import type { Fragment } from '../../shell/visuals/windgap/remains';
import { FlagBed } from '../../shell/visuals/windgap/roots';

import { abutments } from '../../shell/visuals/windgap/abutments';
import { causeway } from '../../shell/visuals/windgap/causeway';
import { Bed, centreZ } from '../../shell/visuals/windgap/range';
import { spread } from '../../shell/visuals/lumen/countdown';

const field = new Field(2026, plainVersion);

it('첫 표석에서 선돌지기의 문까지 노면과 날씨가 끊기지 않는다', () => {
  for (let z = 5; z >= -192; z -= 0.5) {
    expect(inPass(z)).toBe(true);
    expect(viewOfPass(z)).toBe(1);
    expect(paving(0, z)).toBeLessThan(0);
    expect(grade(field.terrain, 0, z)).toBe(field.terrain.getTerrainHeight(0, z));
  }
});

it('문에서 벌어진 석판은 빔 회피 위치를 지나 양쪽 풀밭 안에서 끝난다', () => {
  for (const side of [-1, 1]) {
    expect(paving(side * 5, -167)).toBeGreaterThan(0);
    for (let x = 0; x <= 6; x += 0.5) {
      expect(paving(side * x, -178.25)).toBeLessThan(0);
    }
    expect(paving(side * 12, centreZ)).toBeLessThan(0);
    expect(paving(side * 20, centreZ)).toBeGreaterThan(0);
    expect(paving(side * 5, -218)).toBeGreaterThan(0);
  }
});

it('갈림길의 층리는 양편의 보행 경계보다 낮고 밖에 있다', () => {
  const bed = new Bed();
  abutments(bed, field.terrain);
  const rock = bed.geometry();
  const points = rock.getAttribute('position');
  expect(points.count).toBeGreaterThan(0);
  for (let i = 0; i < points.count; i++) {
    if (points.getY(i) >= 0 || field.terrain.walkable(points.getX(i), points.getZ(i))) {
      throw Error('경계를 넘은 절벽 ' + i);
    }
  }
  rock.dispose();
});

it('출구의 끊긴 아치와 반대편 둑은 모두 걸을 수 있는 길 밖에 있다', () => {
  const bed = new Bed();
  const { terrain } = field;
  causeway(bed, terrain);
  const span = bed.geometry();
  const points = span.getAttribute('position');
  let west = -Infinity,
    east = -Infinity;
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i),
      y = points.getY(i),
      z = points.getZ(i);
    if (!beyond(terrain, x, z, 0) || terrain.walkable(x, z)) throw Error('통로를 가린 석재 ' + i);
    if (x < 0) west = Math.max(west, y);
    else east = Math.max(east, y);
  }
  expect(west).toBeGreaterThan(4);
  expect(east).toBeGreaterThan(0.5);
  expect(east).toBeLessThan(2);
  span.dispose();
});

it('금빛 두 원이 예고에서 벌어지고 쳐내기 때는 본래 위치에 포개진다', () => {
  const signal = { x: 0, y: 0.069, z: -192, outer: 3.05, inner: 1.986, flash: false, elapsed: 14 };
  const start = spread(signal);
  expect(start.outer).toBeGreaterThan(signal.outer);
  expect(start.inner / start.outer).toBeCloseTo(signal.inner / signal.outer);
  const finish = { ...signal, inner: signal.outer, flash: true };
  expect(spread(finish)).toEqual(finish);
});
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

it('원형 단은 얕은 턱만 남기고 석판에서 떨어진 잔돌은 그 밖에 묻힌다', () => {
  const bed = new FlagBed();
  const chips: Fragment[] = [];
  const slabs = flags(field.terrain, bed, chips);
  // The raised course can cast a shadow across the groove, but must
  // stay below the 69 mm combat tell and within the paving relief.
  const points = slabs.getAttribute('position');
  let rim = -Infinity,
    step = -Infinity,
    skirt = -Infinity;
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i),
      z = points.getZ(i);
    const r = Math.hypot(x, z - centreZ);
    if (r > plinth) continue;
    const h = points.getY(i) - field.terrain.getTerrainHeight(x, z);
    if (!(h <= 0.034001)) throw Error('보행면에서 벗어난 단 ' + i);
    if (r > plinth - 0.12) skirt = Math.max(skirt, h);
    if (r > stepRadius - 0.12 && r <= stepRadius) step = Math.max(step, h);
    if (r > dial - 0.12 && r <= dial) rim = Math.max(rim, h);
  }
  expect(rim).toBeGreaterThan(0.02);
  expect(step).toBeLessThan(rim);
  expect(skirt).toBeLessThan(step);
  expect(skirt).toBeGreaterThan(0);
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

it('정상 GLB의 검선과 망토는 기존 관절에 붙고 새 장식은 보행과 표식을 비운다', async () => {
  const data = await readFile('public/assets/' + modelFiles.eclipse);
  const model = await new GLTFLoader().parseAsync(Uint8Array.from(data).buffer, '');
  const edge = part(model, 'Sunsteel');
  expect(edge.parent?.name).toBe('SwordAxis');
  expect(edge.parent?.parent?.name).toBe('SwordArm');
  edge.geometry.computeBoundingBox();
  expect(edge.geometry.boundingBox!.min.y).toBeCloseTo(0.33, 5);
  expect(edge.geometry.boundingBox!.max.y).toBeCloseTo(2.43, 5);
  const cape = part(model, 'Mantle');
  expect(cape.parent?.name).toBe('Harness');
  expect(cape.position.y).toBeCloseTo(0.72, 5);
  expect(cape.position.z).toBeCloseTo(-0.18, 5);
  for (const side of ['SwordShoulder', 'FreeShoulder']) {
    expect(part(model, side).parent).toBe(cape.parent);
  }

  const flags = part(model, 'Pavement').geometry;
  flags.computeBoundingBox();
  expect(flags.boundingBox!.max.y).toBeLessThan(0.024);
  const { arena } = field.eclipse;
  for (const name of ['Verge', 'BentGrass']) {
    const p = part(model, name).geometry.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      if (field.terrain.walkable(arena.x + p.getX(i), arena.z + p.getZ(i)))
        throw Error(name + ' 보행 경계 침범 ' + i);
    }
  }
});

it('그늘바람 망토의 등판은 고정되고 제동 뒤 이어진 밑단의 변위가 가라앉는다', async () => {
  const data = await readFile('public/assets/' + modelFiles.eclipse);
  const model = await new GLTFLoader().parseAsync(Uint8Array.from(data).buffer, '');
  const cape = part(model, 'Mantle');
  const drape = hangingMantle(cape);
  const points = cape.geometry.getAttribute('position');
  const uv = cape.geometry.getAttribute('uv');
  const indices = Array.from({ length: points.count }, (_, i) => i);
  const root = indices.filter((i) => uv.getY(i) >= 0.875);
  const tips = indices.filter(
    (i) => uv.getY(i) === 0 && Math.abs(((uv.getX(i) * 3) % 1) - 0.5) < 1e-5,
  );
  expect(tips).toHaveLength(3);
  // The last row spans the full sheet without duplicate vertices at the folds.
  const hem = indices.filter((i) => uv.getY(i) === 0);
  expect(hem).toHaveLength(indices.filter((i) => uv.getY(i) === 1).length);
  const read = (i: number) => new Vector3().fromBufferAttribute(points, i);
  const rest = root.map(read);
  const body = cape.parent!;
  drape(0, 0, false);
  for (let t = 1; t <= 7; t++) {
    body.position.z += 0.4;
    body.rotation.x = 0.61;
    drape(t, body.rotation.x, true);
  }
  body.rotation.x = 0.94;
  body.position.y -= 0.18;
  drape(8, body.rotation.x, false);
  const brake = tips.map(read);
  drape(8, body.rotation.x, false);
  expect(tips.map(read)).toEqual(brake);
  drape(9, body.rotation.x, false);
  const travel = tips.map((i, j) => read(i).distanceTo(brake[j]!));
  expect(Math.min(...travel)).toBeGreaterThan(0.01);
  expect(Math.max(...travel) - Math.min(...travel)).toBeGreaterThan(0.01);
  expect(root.map(read)).toEqual(rest);
  for (let t = 10; t < 60; t++) drape(t, body.rotation.x, false);
  const stopped = tips.map(read);
  drape(60, body.rotation.x, false);
  for (const [j, i] of tips.entries()) expect(read(i).distanceTo(stopped[j]!)).toBeLessThan(0.001);
});
