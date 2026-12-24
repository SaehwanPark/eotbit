import { expect, it } from 'vitest';
import {
  BatchedMesh,
  Group,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  OctahedronGeometry,
  Vector3,
} from 'three';
import { armorBatch } from '../../shell/visuals/armorBatch';

it('갑옷을 묶어도 몸통과 관절을 따라 검 손잡이가 회전하고 별도 발광부가 남는다', () => {
  const root = new Group(),
    shoulder = new Group(),
    sword = new Group();
  const plate = new MeshStandardMaterial();
  const hilt = new Mesh(new OctahedronGeometry(0.1), plate);
  const gem = new Mesh(hilt.geometry, plate.clone());
  root.add(shoulder);
  shoulder.add(sword);
  sword.add(hilt, gem);
  root.position.set(50, 10, -470);
  root.rotation.y = 0.83;
  shoulder.position.set(0.2, 1.4, 0);
  sword.position.set(0, -0.4, 0.23);
  hilt.position.set(0, 0.07, 0);
  const update = armorBatch(root, plate);
  const batch = root.children.find((o) => o instanceof BatchedMesh)!;
  const local = new Matrix4();
  for (const angle of [0, 1.4, -0.41]) {
    shoulder.rotation.x = angle;
    sword.rotation.y = -2 * angle;
    root.position.x += 2;
    update();
    batch.getMatrixAt(0, local);
    const end = new Vector3(0, 0.1, 0);
    const actual = end.clone().applyMatrix4(local).applyMatrix4(batch.matrixWorld);
    expect(actual.distanceTo(end.applyMatrix4(hilt.matrixWorld))).toBeLessThan(1e-5);
  }
  expect(batch.castShadow && batch.receiveShadow).toBe(true);
  expect(gem.visible).toBe(true);
  expect(hilt.visible).toBe(false);
});
