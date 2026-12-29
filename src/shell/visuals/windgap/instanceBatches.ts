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
  const cells: { bounds: Box3; count: number }[] = [];
  const rows = new Uint32Array(mesh.count);
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, matrix);
    const x = matrix.elements[12];
    const z = matrix.elements[14];
    const key = Math.floor(x / size) + ',' + Math.floor(z / size);
    let cell = indices.get(key);
    if (cell === undefined) {
      cell = cells.length;
      indices.set(key, cell);
      cells.push({ bounds: new Box3(), count: 0 });
    }
    rows[i] = cell;
    const entry = cells[cell]!;
    entry.count++;
    // The root picks a cell. Include every vertex, even after wind bends it.
    extent.copy(shape.boundingBox!);
    expand?.(extent, matrix);
    entry.bounds.union(extent.applyMatrix4(matrix));
  }
  // Leave a centimetre for round-off at the clipping planes.
  for (const cell of cells) cell.bounds.expandByScalar(0.01);
  return { cells, rows };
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
  options?: { expand?: ExpandBounds; maxFraction?: number },
) {
  if (!mesh.count) {
    parent.add(mesh);
    return;
  }
  const { cells, rows } = cellsOf(mesh, cellSize, options?.expand);
  const limit = mesh.count * (options?.maxFraction ?? 1);
  // Keep the original sort centre and the order of equal-depth fragments.
  mesh.computeBoundingSphere();
  const matrices = mesh.instanceMatrix.clone();
  const colors = mesh.instanceColor!.clone();
  const identity = new Matrix4();
  function install(batch: InstancedMesh) {
    let visibleCount = rows.length;
    const visible = new Uint8Array(cells.length).fill(1);
    const world = new Box3();
    const poses = batch.instanceMatrix.setUsage(DynamicDrawUsage);
    const tints = batch.instanceColor!.setUsage(DynamicDrawUsage);
    // Three tests this view before uploading the instance buffers. Leave them
    // untouched while camera motion doesn't cross any of the cell bounds.
    batch.intersectsFrustum = (frustum) => {
      let changed = false;
      const fixed = batch.matrixWorld.equals(identity);
      for (let i = 0; i < cells.length; i++) {
        const { bounds: box, count } = cells[i]!;
        const bounds = fixed ? box : world.copy(box).applyMatrix4(batch.matrixWorld);
        const seen = Number(frustum.intersectsBox(bounds));
        if (visible[i] === seen) continue;
        visibleCount += seen ? count : -count;
        visible[i] = seen;
        changed = true;
      }
      if (!changed) return batch.count > 0;
      // When a turn reveals most of the meadow, repeated multi-megabyte
      // uploads can stall the render thread. Keep the full original order
      // until there is enough offscreen grass to justify compacting again.
      if (visibleCount > limit) {
        if (batch.count === rows.length) return true;
        poses.array.set(matrices.array);
        tints.array.set(colors.array);
        batch.count = rows.length;
      } else {
        let n = 0;
        for (let i = 0; i < rows.length; i++) {
          if (!visible[rows[i]!]) continue;
          poses.copyAt(n, matrices, i);
          tints.copyAt(n, colors, i);
          n++;
        }
        batch.count = n;
      }
      if (!batch.count) return false;
      upload(poses, batch.count);
      upload(tints, batch.count);
      return true;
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
