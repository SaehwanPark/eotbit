import { expect, it } from 'vitest';
import { plainVersion } from '../../domain/progression/journey';
import { Field } from '../../simulation/field/field';
import { flags } from '../../shell/visuals/windgap/flags';
import { apron } from '../../shell/visuals/windgap/gravel';
import { debris, type Fragment } from '../../shell/visuals/windgap/remains';
import { FlagBed } from '../../shell/visuals/windgap/roots';
import { cutbank } from '../../shell/visuals/windgap/cutbank';
import { strata } from '../../shell/visuals/windgap/strata';

const field = new Field(2026, plainVersion);
const { terrain } = field;

it('보행 단차와 낙하 경계, 큰 돌, 다음 뜰 너머의 원본은 남긴다', () => {
  const shards: Fragment[] = [];
  const bed = new FlagBed();
  flags(terrain, bed, shards).dispose();
  apron(terrain, bed, shards);
  const pieces = debris(field).concat(shards);
  const { retained, geometry } = strata(terrain, pieces);
  expect(retained.size).toBeLessThan(pieces.length);
  for (const p of pieces) {
    if (retained.has(p)) continue;
    if (
      !['Talus', 'Chip'].includes(p.shape) ||
      p.z < -144 ||
      p.z > 12 ||
      p.radius > 0.09 ||
      p.y + p.height > 0.034 ||
      terrain.edgeDistance(p.x, p.z) >= 0
    )
      throw Error('잘못 묶은 석편 ' + JSON.stringify(p));
  }
  const v = geometry.getAttribute('position');
  let flake = false;
  for (let i = 0; i < v.count; i++) {
    const x = v.getX(i),
      y = v.getY(i),
      z = v.getZ(i);
    if (!(z >= -144 && z <= 12)) throw Error('석층 범위 초과');
    if (terrain.walkable(x, z)) {
      if (y > terrain.getTerrainHeight(x, z) + 0.03401) throw Error('단차 돌출');
      flake ||= y > 0;
    }
  }
  expect(flake).toBe(true);
  geometry.dispose();
});

it('깎인 돌턱은 기단부터 꼭대기까지 보행 경계 밖에 둔다', () => {
  const g = cutbank(terrain);
  const v = g.getAttribute('position');
  let peak = -Infinity;
  for (let i = 0; i < v.count; i++) {
    const x = v.getX(i),
      z = v.getZ(i);
    if (terrain.walkable(x, z) || !(z >= -144 && z <= 12)) throw Error('돌턱 경계 초과');
    peak = Math.max(peak, v.getY(i));
  }
  expect(peak).toBeGreaterThan(1);
  g.dispose();
});
