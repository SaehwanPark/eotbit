import {
  BatchedMesh,
  Float32BufferAttribute,
  Matrix4,
  Mesh,
  type Group,
  type MeshStandardMaterial,
} from 'three';

// 판금의 거칠기와 금속성을 정점에 실어 기존 배치 하나에 그린다. 원래 메시를 관절로 남겨 손과 발의
// 자세 계산을 공유하고, 조명이 다른 망토나 피격 표시가 있는 흉갑은 따로 둔다.
export function armorBatch(
  root: Group,
  material: MeshStandardMaterial,
  steel?: MeshStandardMaterial,
) {
  const joints: Mesh[] = [];
  root.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    const plate =
      node.material === material ? material : node.material === steel ? steel : undefined;
    if (!plate) return;
    if (steel && !node.geometry.hasAttribute('plateFinish')) {
      const count = node.geometry.getAttribute('position').count;
      const properties = new Float32BufferAttribute(count * 2, 2);
      for (let i = 0; i < count; i++) properties.setXY(i, plate.roughness, plate.metalness);
      node.geometry.setAttribute('plateFinish', properties);
    }
    joints.push(node);
  });
  const count = joints.reduce(
    (total, part) => total + part.geometry.getAttribute('position').count,
    0,
  );
  const batch = new BatchedMesh(joints.length, count, 0, material);
  batch.castShadow = batch.receiveShadow = true;
  // 매 틱 자세가 바뀌므로 첫 자세의 경계 구로 관절을 숨기지 않는다.
  batch.frustumCulled = batch.perObjectFrustumCulled = batch.sortObjects = false;
  for (const part of joints) {
    batch.addInstance(batch.addGeometry(part.geometry));
    part.visible = false;
  }
  root.add(batch);
  const local = new Matrix4(),
    inverse = new Matrix4();
  return () => {
    root.updateWorldMatrix(true, true);
    inverse.copy(root.matrixWorld).invert();
    for (let i = 0; i < joints.length; i++)
      batch.setMatrixAt(i, local.multiplyMatrices(inverse, joints[i]!.matrixWorld));
  };
}
