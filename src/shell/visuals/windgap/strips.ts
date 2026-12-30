import {
  Box3,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Vector3,
  type BufferGeometry,
  type Group,
  type MeshStandardMaterial,
  type Frustum,
} from 'three';
import { addInstanceBatches } from './instanceBatches';
import { reach, receding, type Moor } from './moor';

type Scatter = InstancedMesh<BufferGeometry, MeshStandardMaterial>;
type Expand = (bounds: Box3, pose: Matrix4) => void;
const corner = new Vector3();

// Projection on the inward near-plane normal is a lower bound on radial
// distance. Include roots in the box even when a mesh leans away from them.
export function inReach(frustum: Frustum, box: Box3) {
  const plane = frustum.planes[5]!;
  const { x, y, z } = plane.normal;
  corner.set(
    x < 0 ? box.max.x : box.min.x,
    y < 0 ? box.max.y : box.min.y,
    z < 0 ? box.max.z : box.min.z,
  );
  return plane.distanceToPoint(corner) <= reach && frustum.intersectsBox(box);
}

// Sort once by world cell. No per-frame reordering or instance reuploads
// in a transition. The high lip and all later courts retain the old path.
export function strips(
  parent: Group,
  source: Scatter,
  field: Moor | undefined,
  name: string,
  radius: number,
  wind?: Expand,
) {
  const options = wind ? { expand: wind, maxFraction: 0.6 } : undefined;
  if (!field) {
    addInstanceBatches(parent, source, 8, options);
    return;
  }
  const cells = new Map<string, number[]>(),
    untouched: number[] = [];
  const matrix = new Matrix4(),
    origin = new Vector3();
  for (let i = 0; i < source.count; i++) {
    source.getMatrixAt(i, matrix);
    const { x, y, z } = origin.setFromMatrixPosition(matrix);
    const r = radius * matrix.getMaxScaleOnAxis();
    if (z < -143 || z > 11 || Math.abs(x) > 28 || y < -0.14 || y > 0.02 || (!wind && r > 0.14)) {
      untouched.push(i);
      continue;
    }
    const id = Math.floor(x / 16) + '.' + Math.floor(z / 16);
    if (!cells.has(id)) cells.set(id, []);
    cells.get(id)!.push(i);
    field.deposit(x, z, r, !!wind);
  }
  function copy(ids: number[], material: MeshStandardMaterial) {
    const part = new InstancedMesh(source.geometry, material, ids.length);
    part.name = source.name;
    part.receiveShadow = source.receiveShadow;
    const colors = source.instanceColor!;
    part.instanceColor = new InstancedBufferAttribute(new Float32Array(3 * ids.length), 3);
    for (const [i, id] of ids.entries()) {
      part.instanceMatrix.copyAt(i, source.instanceMatrix, id);
      part.instanceColor!.copyAt(i, colors, id);
    }
    return part;
  }
  if (untouched.length) addInstanceBatches(parent, copy(untouched, source.material), 8, options);
  const surface = receding(source.material);
  const shape = source.geometry;
  if (!shape.boundingBox) shape.computeBoundingBox();
  const extent = new Box3();
  for (const [id, ids] of cells) {
    const strip = copy(ids, surface);
    strip.name = 'Windgap.' + name + '.' + id;
    const bounds = new Box3();
    for (const i of ids) {
      source.getMatrixAt(i, matrix);
      extent.copy(shape.boundingBox!);
      wind?.(extent, matrix);
      bounds.union(extent.applyMatrix4(matrix));
      bounds.expandByPoint(origin.setFromMatrixPosition(matrix));
    }
    bounds.expandByScalar(0.06);
    strip.intersectsFrustum = (frustum) =>
      'planes' in frustum ? inReach(frustum, bounds) : frustum.intersectsBox(bounds);
    parent.add(strip);
  }
}
