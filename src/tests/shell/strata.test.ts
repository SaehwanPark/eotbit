import { expect, it } from 'vitest';
import { plainVersion } from '../../domain/progression/journey';
import { Field } from '../../simulation/field/field';
import { flags } from '../../shell/visuals/windgap/flags';
import { apron } from '../../shell/visuals/windgap/gravel';
import { debris, type Fragment } from '../../shell/visuals/windgap/remains';
import { FlagBed } from '../../shell/visuals/windgap/roots';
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
      p.radius > 0.132 ||
      p.y + p.height > 0.034 ||
      terrain.edgeDistance(p.x, p.z) >= 0
    )
      throw Error('잘못 묶은 석편 ' + JSON.stringify(p));
  }
  const v = geometry.getAttribute('position');
  let crag = false,
    flake = false;
  for (let i = 0; i < v.count; i++) {
    const x = v.getX(i),
      y = v.getY(i),
      z = v.getZ(i);
    if (!(z >= -144 && z <= 12)) throw Error('석층 범위 초과');
    if (terrain.walkable(x, z)) {
      if (y > terrain.getTerrainHeight(x, z) + 0.03401) throw Error('단차 돌출');
      flake ||= y > 0;
    } else crag ||= y > 1;
  }
  expect(flake && crag).toBe(true);
  geometry.dispose();
});
