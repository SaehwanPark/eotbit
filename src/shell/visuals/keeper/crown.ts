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
    // A broad sill straight off the bearing, then two faces of a single
    // taper. Keep the broken edges of the cleft nearly parallel up the spire.
    const sill = level(h, 0.36);
    const taper = level(Math.max(0, h - 0.55), 0.99);
    const cleft = level(Math.abs(x), 0.42);
    const inner = 1 - profile(cleft);
    const width =
      1 + 0.17 * profile(sill) + (0.26 - 0.57 * inner) * profile(shoulder) - 0.36 * profile(taper);
    // Recess the outer arris into a broad return. Leave the full depth
    // along the split so that it reads as a cut through solid stone.
    const edge = level(Math.max(0, Math.abs(x) - 0.39), 0.35);
    const depth = 1 + 0.63 * profile(point) - 0.32 * profile(edge) * profile(shoulder);
    position.setXYZ(i, x * width - pivot.x, y + 0.91 * profile(point), z * depth);

    // Transport the authored tangent frame through the same change of
    // section. Rebuilding it from the split UV islands would reveal seams.
    const rise = gradient(point, 1.54);
    slope.set(
      width + 0.57 * Math.abs(x) * gradient(cleft, 0.42) * profile(shoulder),
      x *
        (0.17 * gradient(sill, 0.36) +
          (0.26 - 0.57 * inner) * gradient(shoulder, 0.66) -
          0.36 * gradient(taper, 0.99)),
      0,
      0,
      1 + 0.91 * rise,
      0,
      -0.32 * z * Math.sign(x) * gradient(edge, 0.35) * profile(shoulder),
      z * (0.63 * rise - 0.32 * profile(edge) * gradient(shoulder, 0.66)),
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
