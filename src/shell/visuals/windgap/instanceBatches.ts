import {
  Box3,
  DynamicDrawUsage,
  Matrix4,
  type Group,
  type InstancedBufferAttribute,
  type InstancedMesh,
} from 'three';

// The sun sees the normal layer too. Only the extra depth batches live here.
export const stoneShadowLayer = 30;

type ExpandBounds = (bounds: Box3, transform: Matrix4) => void;

function cellsOf(mesh: InstancedMesh, size: number, expand?: ExpandBounds) {
  const shape = mesh.geometry;
  if (!shape.boundingBox) shape.computeBoundingBox();
  const matrix = new Matrix4();
  const extent = new Box3();
  const indices = new Map<string, number>();
  const boxes: Box3[] = [];
  const rows = new Uint32Array(mesh.count);
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, matrix);
    const x = matrix.elements[12];
    const z = matrix.elements[14];
    const key = Math.floor(x / size) + ',' + Math.floor(z / size);
    let cell = indices.get(key);
    if (cell === undefined) {
      cell = boxes.length;
      indices.set(key, cell);
      boxes.push(new Box3());
    }
    rows[i] = cell;
    // The root picks a cell. Include every vertex, even after wind bends it.
    extent.copy(shape.boundingBox!);
    expand?.(extent, matrix);
    boxes[cell]!.union(extent.applyMatrix4(matrix));
  }
  // Leave a centimetre for round-off at the clipping planes.
  for (const box of boxes) box.expandByScalar(0.01);
  return { boxes, rows };
}

function upload(attribute: InstancedBufferAttribute, count: number) {
  attribute.clearUpdateRanges();
  attribute.addUpdateRange(0, attribute.itemSize * count);
  attribute.needsUpdate = true;
}

export function addInstanceBatches(
  parent: Group,
  mesh: InstancedMesh,
  cellSize: number,
  expand?: ExpandBounds,
) {
  if (!mesh.count) {
    parent.add(mesh);
    return;
  }
  const { boxes, rows } = cellsOf(mesh, cellSize, expand);
  // Keep the original sort centre and the order of equal-depth fragments.
  mesh.computeBoundingSphere();
  const matrices = mesh.instanceMatrix.clone();
  const colors = mesh.instanceColor!.clone();
  const identity = new Matrix4();
  function install(batch: InstancedMesh) {
    const visible = new Uint8Array(boxes.length).fill(1);
    const world = new Box3();
    const poses = batch.instanceMatrix.setUsage(DynamicDrawUsage);
    const tints = batch.instanceColor!.setUsage(DynamicDrawUsage);
    // Three tests this view before uploading the instance buffers. Leave them
    // untouched while camera motion doesn't cross any of the cell bounds.
    batch.intersectsFrustum = (frustum) => {
      let changed = false;
      const fixed = batch.matrixWorld.equals(identity);
      for (let i = 0; i < boxes.length; i++) {
        const box = boxes[i]!;
        const bounds = fixed ? box : world.copy(box).applyMatrix4(batch.matrixWorld);
        const seen = Number(frustum.intersectsBox(bounds));
        if (visible[i] === seen) continue;
        visible[i] = seen;
        changed = true;
      }
      if (changed) {
        let n = 0;
        for (let i = 0; i < rows.length; i++) {
          if (!visible[rows[i]!]) continue;
          poses.copyAt(n, matrices, i);
          tints.copyAt(n, colors, i);
          n++;
        }
        batch.count = n;
        if (n) {
          upload(poses, n);
          upload(tints, n);
        }
      }
      return batch.count > 0;
    };
    parent.add(batch);
  }
  // A caster behind the eye may still shadow the road. Never reuse the
  // player's compacted list for the light, or overwrite it during that pass.
  if (mesh.castShadow) {
    const shadow = mesh.clone();
    shadow.layers.set(stoneShadowLayer);
    mesh.castShadow = false;
    install(shadow);
  }
  install(mesh);
}
