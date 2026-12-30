import { Matrix3, Mesh, Vector3, type BufferGeometry, type Object3D } from 'three';

// Old highland saves share this file. Detach the outer returns before
// collecting both visible surfaces and blade contact meshes.
export function fitFeet(root: Object3D, expanded: boolean) {
  for (const side of ['West', 'East']) {
    const foot = root.getObjectByName('Foot' + side)!;
    const cut = foot.children.find(
      (piece) => piece instanceof Mesh && piece.geometry.userData['windgapFoot'] === true,
    );
    if (!cut) throw new Error('선돌지기 받침 누락 ' + side);
    if (!expanded) foot.remove(cut);
  }
}

// Keep the entire circular bearing and the low striking face as delivered.
// Above the bearing, broaden the shoulders first, then carry a deep section
// up to the broken points. The seam, bevels and inlaid strips share the cut.
function carve(geometry: BufferGeometry, pivot: Vector3) {
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const tangent = geometry.getAttribute('tangent');
  const n = new Vector3(),
    t = new Vector3();
  const slope = new Matrix3();
  const level = (h: number, span: number) => Math.min(1, h / span);
  const profile = (u: number) => u * u * (3 - 2 * u);
  const gradient = (u: number, span: number) => (6 * u * (1 - u)) / span;
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    const h = y + pivot.y - 0.67;
    if (h <= 0) continue;
    const x = position.getX(i) + pivot.x;
    const z = position.getZ(i);
    const shoulder = level(h, 0.66),
      point = level(h, 1.54);
    const width = 1 + 0.46 * profile(shoulder);
    const depth = 1 + 0.63 * profile(point);
    position.setXYZ(i, x * width - pivot.x, y + 0.91 * profile(point), z * depth);

    // Transport the authored tangent frame through the same change of
    // section. Rebuilding it from the split UV islands would reveal seams.
    const rise = gradient(point, 1.54);
    slope.set(
      width,
      0.46 * x * gradient(shoulder, 0.66),
      0,
      0,
      1 + 0.91 * rise,
      0,
      0,
      0.63 * z * rise,
      depth,
    );
    t.fromBufferAttribute(tangent, i).applyMatrix3(slope).normalize();
    n.fromBufferAttribute(normal, i).applyNormalMatrix(slope.invert().transpose());
    tangent.setXYZ(i, t.x, t.y, t.z);
    normal.setXYZ(i, n.x, n.y, n.z);
  }
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
}

// One physical silhouette at every distance. The loader gives this scene
// its own meshes. Shape them once before binding the hinges and contact rays.
export function crown(root: Object3D) {
  for (const side of ['West', 'East']) {
    const slab = root.getObjectByName('Crown' + side)!;
    slab.traverse((piece) => {
      if (piece instanceof Mesh) carve(piece.geometry, slab.position);
    });
    const flank = root.getObjectByName('Upper' + side)!;
    flank.position.set(Math.sign(flank.position.x) * 1.71, 1.68, 0);
    flank.scale.set(1.38, 1.49, 1.38);
  }
}
