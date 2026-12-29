import { expect, it } from 'vitest';
import {
  BoxGeometry,
  Color,
  Frustum,
  Group,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
} from 'three';
import { addInstanceBatches, stoneShadowLayer } from '../../shell/visuals/windgap/instanceBatches';
import { allowForWind } from '../../shell/visuals/windgap/meadow';
import { tuft } from '../../shell/visuals/windgap/tuft';

function view(left: number, right: number) {
  return new Frustum().setFromProjectionMatrix(
    new Matrix4().makeOrthographic(left, right, 3, -3, 1, 20),
  );
}

function stones(castShadow: boolean) {
  const root = new Group();
  const mesh = new InstancedMesh(new BoxGeometry(2, 2, 2), new MeshBasicMaterial(), 3);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  for (const [i, x] of [-17, 70, 17].entries()) {
    const pose = new Matrix4().makeRotationY(Math.PI / 4).setPosition(x, 0, -10);
    mesh.setMatrixAt(i, pose);
    mesh.setColorAt(i, new Color(i / 4, 1, 0));
  }
  mesh.computeBoundingSphere();
  const original = mesh.clone();
  addInstanceBatches(root, mesh, 8);
  return { root, mesh, original };
}

function rows(mesh: InstancedMesh) {
  return Array.from({ length: mesh.count }, (_, i) => {
    const matrix = new Matrix4();
    const color = new Color();
    mesh.getMatrixAt(i, matrix);
    mesh.getColorAt(i, color);
    return [matrix, color];
  });
}

it('중심 밖의 모서리와 화면 뒤 그림자를 서로 독립적으로 남긴다', () => {
  const { mesh, root, original } = stones(true);
  const depth = root.children.find((o) => o.castShadow);
  if (!(depth instanceof InstancedMesh)) throw Error('그림자용 돌 누락');
  const [left, far, right] = rows(original);
  expect(depth.layers.isEnabled(stoneShadowLayer)).toBe(true);
  expect(depth.layers.isEnabled(0)).toBe(false);
  expect(mesh.castShadow).toBe(false);
  expect(mesh.receiveShadow).toBe(true);
  expect(mesh.intersectsFrustum(view(-16, 16))).toBe(true);
  expect(depth.intersectsFrustum(view(69, 71))).toBe(true);
  expect(rows(mesh)).toEqual([left, right]);
  expect(rows(depth)).toEqual([far]);
  expect(mesh.boundingSphere).toEqual(original.boundingSphere);

  expect(mesh.intersectsFrustum(view(90, 100))).toBe(false);
  expect(rows(depth)).toEqual([far]);
  expect(mesh.intersectsFrustum(view(-100, 100))).toBe(true);
  expect(rows(mesh)).toEqual(rows(original));
});

it('그림자를 만들지 않는 자갈도 상위 변환과 시야 이동을 반영한다', () => {
  const { mesh, root, original } = stones(false);
  expect(root.children).toEqual([mesh]);
  root.position.x = 20;
  root.updateMatrixWorld();
  expect(mesh.intersectsFrustum(view(2, 4))).toBe(true);
  expect(rows(mesh)).toEqual([rows(original)[0]]);
  root.position.x = 0;
  root.updateMatrixWorld();
  expect(mesh.intersectsFrustum(view(2, 4))).toBe(false);
});

it('바람에 시야로 들어오는 이삭을 남기고 같은 격자는 다시 올리지 않는다', () => {
  const shape = tuft(2);
  const positions = shape.getAttribute('position');
  const uv = shape.getAttribute('uv');
  let tip = Infinity;
  for (let i = 0; i < positions.count; i++) {
    const gust = 0.66 + 0.211 + 0.16 + 0.127;
    const bend = 0.427 * gust * uv.getX(i) * Math.max(0, positions.getY(i));
    tip = Math.min(tip, positions.getX(i) - bend);
  }
  shape.computeBoundingBox();
  const edge = (tip + shape.boundingBox!.min.x) / 2;
  expect(tip).toBeLessThan(edge);
  const plants = new Group();
  const mesh = new InstancedMesh(shape, new MeshBasicMaterial(), 2);
  for (const [i, x] of [16, 0].entries()) {
    mesh.setMatrixAt(i, new Matrix4().makeScale(1, 1.1, 1).setPosition(x, 0, -10));
    mesh.setColorAt(i, new Color(i, 0, 0));
  }
  const original = rows(mesh);
  addInstanceBatches(plants, mesh, 8, { expand: allowForWind });
  expect(plants.children).toEqual([mesh]);
  expect(mesh.intersectsFrustum(view(-4, edge))).toBe(true);
  expect(rows(mesh)).toEqual([original[1]]);
  const version = mesh.instanceMatrix.version;
  expect(mesh.intersectsFrustum(view(-4, edge + 0.001))).toBe(true);
  expect(mesh.instanceMatrix.version).toBe(version);
  expect(mesh.intersectsFrustum(view(15, 17))).toBe(true);
  expect(rows(mesh)).toEqual([original[0]]);
  expect(mesh.intersectsFrustum(view(-4, edge))).toBe(true);
  expect(rows(mesh)).toEqual([original[1]]);
});

it('넓은 시야에서는 전체 원본을 재사용하고 다시 좁아지면 필요한 행만 올린다', () => {
  const mesh = new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial(), 3);
  for (const [i, x] of [0, 16, 32].entries()) {
    mesh.setMatrixAt(i, new Matrix4().makeTranslation(x, 0, -10));
    mesh.setColorAt(i, new Color(i, 0, 0));
  }
  const original = rows(mesh);
  addInstanceBatches(new Group(), mesh, 8, { maxFraction: 0.6 });
  expect(mesh.intersectsFrustum(view(15, 17))).toBe(true);
  expect(rows(mesh)).toEqual([original[1]]);
  expect(mesh.intersectsFrustum(view(15, 33))).toBe(true);
  expect(rows(mesh)).toEqual(original);
  const version = mesh.instanceMatrix.version;
  expect(mesh.intersectsFrustum(view(-1, 17))).toBe(true);
  expect(mesh.instanceMatrix.version).toBe(version);
  expect(rows(mesh)).toEqual(original);
  expect(mesh.intersectsFrustum(view(31, 33))).toBe(true);
  expect(rows(mesh)).toEqual([original[2]]);
});
