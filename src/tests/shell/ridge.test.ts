import { expect, it } from 'vitest';
import {
  Box3,
  BoxGeometry,
  Color,
  Frustum,
  Group,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Vector3,
} from 'three';
import { plainVersion } from '../../domain/progression/journey';
import { Field } from '../../simulation/field/field';
import { inReach, strips } from '../../shell/visuals/windgap/strips';
import { moor, reach } from '../../shell/visuals/windgap/moor';
import { ridge } from '../../shell/visuals/windgap/ridge';

it('두 능선의 닫힌 단면은 갈림길을 비우고 실제 깊이를 갖는다', () => {
  const { terrain } = new Field(2026, plainVersion);
  for (const east of [false, true]) {
    const ranges = [];
    for (const far of [false, true]) {
      const g = ridge(terrain, east, far);
      if (!g) throw Error('능선 누락');
      const p = g.getAttribute('position');
      const section = [];
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          z = p.getZ(i);
        if (!(z >= -144 && z <= 12) || terrain.walkable(x, z)) throw Error('능선 경계 초과');
        if (z === -90) section.push(Math.abs(x));
      }
      const min = Math.min(...section),
        max = Math.max(...section);
      expect(max - min).toBeGreaterThan(5);
      ranges.push({ min, max });
      g.dispose();
    }
    expect(ranges[0]!.max).toBeLessThan(ranges[1]!.min);
  }
});

const view = new Frustum().setFromProjectionMatrix(
  new Matrix4().makePerspective(-1, 1, 1, -1, 1, 200),
);
it('먼 경계에 걸친 묶음은 남기고 전부 넘어간 뒤에만 제외한다', () => {
  const bounds = new Box3(new Vector3(-1, -1, -reach - 9), new Vector3(1, 1, -reach + 1));
  expect(inReach(view, bounds)).toBe(true);
  bounds.translate(new Vector3(0, 0, -4));
  expect(inReach(view, bounds)).toBe(false);
});

it('모든 원래 변환과 색을 한 번씩 남기고 다음 뜰 너머는 원래 재질로 둔다', () => {
  const mesh = new InstancedMesh(new BoxGeometry(), new MeshStandardMaterial(), 4);
  const z = [-11, -49, -95, -152];
  for (const [i, x] of z.entries()) {
    mesh.setMatrixAt(i, new Matrix4().setPosition(0, -0.01, x));
    mesh.setColorAt(i, new Color(0.25 * i, 0.5, 1));
  }
  const group = new Group(),
    field = moor();
  strips(group, mesh, field, 'Chip', 0.081);
  const found: number[] = [];
  const matrix = new Matrix4(),
    color = new Color();
  for (const o of group.children) {
    if (!(o instanceof InstancedMesh)) throw Error('석편 누락');
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, matrix);
      o.getColorAt(i, color);
      const k = matrix.elements[14];
      expect(matrix.elements[13]).toBeCloseTo(-0.01);
      expect(color.r).toBe(z.indexOf(k) * 0.25);
      expect(o.material === mesh.material).toBe(k === -152);
      found.push(k);
    }
  }
  expect(found.sort((a, b) => b - a)).toEqual(z);
  expect(field.texture.image.data?.some((n) => n > 0)).toBe(true);
});
