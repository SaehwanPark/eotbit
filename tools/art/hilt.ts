import { Box3, Matrix4, Mesh, Ray, Triangle, Vector3, type Object3D } from 'three';
import { gripSpacing } from '../../src/shell/visuals/grip';

// 손잡이 원기둥·고리와 가드가 차지하는 두 보수적 경계 상자. 검 로컬 좌표, m 단위.
const handle = new Box3(new Vector3(-0.067, -0.252, -0.068), new Vector3(0.067, 0.216, 0.068));
const guard = new Box3(new Vector3(-0.037, 0.109, -0.18), new Vector3(0.037, 0.153, 0.18));

function overlap(upper: Mesh, inverse: Matrix4, margin: number) {
  const hilt = handle.clone().expandByScalar(margin);
  const cross = guard.clone().expandByScalar(margin);
  const relative = new Matrix4().multiplyMatrices(inverse, upper.matrixWorld);
  const mesh = upper.geometry,
    vertices = mesh.getAttribute('position');
  const count = mesh.index?.count ?? vertices.count;
  const triangle = new Triangle();
  function read(vertex: Vector3, index: number) {
    vertex.fromBufferAttribute(vertices, mesh.index?.getX(index) ?? index).applyMatrix4(relative);
  }
  for (let i = 0; i < count; i += 3) {
    read(triangle.a, i);
    read(triangle.b, i + 1);
    read(triangle.c, i + 2);
    if (cross.intersectsTriangle(triangle) || hilt.intersectsTriangle(triangle)) return true;
  }
  return false;
}

export function measureGrip(root: Object3D, blade: Object3D, margin = 0) {
  const inverse = blade.matrixWorld.clone().invert();
  function check(side: 'Right' | 'Left') {
    const upper = root.getObjectByName(side + 'Upper');
    const lower = root.getObjectByName(side + 'Forearm');
    if (!(upper instanceof Mesh) || !(lower instanceof Mesh))
      throw Error('팔 관절을 찾을 수 없습니다.');
    const wrist = new Vector3(0, -0.325, 0).applyMatrix4(lower.matrixWorld);
    const grip = new Vector3(0, side === 'Right' ? 0 : -gripSpacing, 0).applyMatrix4(
      blade.matrixWorld,
    );
    const pauldron = upper.getObjectByName(side === 'Right' ? 'ShoulderR' : 'ShoulderL');
    const parts = pauldron instanceof Mesh ? [upper, pauldron] : [upper];
    const overlapBox = parts.some((part) => overlap(part, inverse, margin));
    const handleMesh = blade.getObjectByName('SwordGrip');
    if (!(handleMesh instanceof Mesh)) throw Error('손잡이 메시 누락');
    return {
      contact:
        overlapBox && margin === 0 && parts.some((part) => cutsHandle(part, handleMesh, inverse)),
      distance: wrist.distanceTo(grip),
      overlap: overlapBox,
      wrist: wrist.toArray(),
    };
  }
  return { left: check('Left'), right: check('Right') };
}

// 두 부품의 실제 삼각형을 검 좌표계로 옮기고 모서리가 다른 삼각형의 면을 통과하는지 양방향으로 본다.
export function triangles(part: Mesh, inverse: Matrix4) {
  const transform = new Matrix4().multiplyMatrices(inverse, part.matrixWorld);
  const points = part.geometry.getAttribute('position');
  const index = part.geometry.index;
  function vertex(i: number) {
    return new Vector3().fromBufferAttribute(points, index?.getX(i) ?? i).applyMatrix4(transform);
  }
  const result: Triangle[] = [];
  for (let i = 0; i < (index?.count ?? points.count); i += 3) {
    result.push(new Triangle(vertex(i), vertex(i + 1), vertex(i + 2)));
  }
  return result;
}

export function cuttingTest() {
  const ray = new Ray(),
    hit = new Vector3();
  function through(a: Vector3, b: Vector3, face: Triangle) {
    ray.origin.copy(a);
    ray.direction.subVectors(b, a).normalize();
    if (!ray.intersectTriangle(face.a, face.b, face.c, false, hit)) return false;
    return hit.distanceToSquared(a) < a.distanceToSquared(b);
  }
  function cuts(edge: Triangle, face: Triangle) {
    return (
      through(edge.a, edge.b, face) ||
      through(edge.b, edge.c, face) ||
      through(edge.c, edge.a, face)
    );
  }
  return (a: Triangle, b: Triangle) => cuts(a, b) || cuts(b, a);
}

export function cutsHandle(upper: Mesh, grip: Mesh, inverse: Matrix4) {
  const steel = triangles(grip, inverse);
  const intersect = cuttingTest();
  return triangles(upper, inverse).some(
    (a) =>
      (guard.intersectsTriangle(a) || handle.intersectsTriangle(a)) &&
      steel.some((b) => intersect(a, b)),
  );
}
