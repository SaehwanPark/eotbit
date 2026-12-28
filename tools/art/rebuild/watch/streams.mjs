// The Blender importer rebuilds custom normals on its own loop bases. Verify
// the actual delivered buffers, including sharp edges with a shared position.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { argv } from 'node:process';
import { log } from 'node:console';
const cli = createRequire(import.meta.resolve('@gltf-transform/cli'));
const { NodeIO } = cli('@gltf-transform/core');
const { ALL_EXTENSIONS } = cli('@gltf-transform/extensions');
const { MeshoptDecoder } = await import(cli.resolve('meshoptimizer'));
await MeshoptDecoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

function triangles(p, colors, tangent) {
  const attrs = ['POSITION', 'NORMAL', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0'].map((k) =>
    p.getAttribute(k),
  );
  const dirs = p.getAttribute('TANGENT');
  if (tangent) assert.ok(dirs);
  const id = [],
    tmp = [];
  for (let i = 0; i < attrs[0].getCount(); i++) {
    if (tangent) {
      const [x, y, z, w] = dirs.getElement(i, tmp);
      const [a, b, c] = attrs[1].getElement(i, tmp);
      assert.ok(Math.abs(x * a + y * b + z * c) < 0.00011 && Math.abs(w) === 1);
      assert.ok(Math.abs(Math.hypot(x, y, z) - 1) < 0.00011);
    }
    const code = attrs.map((a) => a.getElement(i, []).join(',')).join('/');
    let key = colors.get(code);
    if (key === undefined) {
      key = colors.size;
      colors.set(code, key);
    }
    id.push(key);
  }
  const index = p.getIndices();
  const length = index?.getCount() ?? id.length;
  const corner = (k) => id[index ? index.getScalar(k) : k];
  const faces = [];
  for (let i = 0; i < length; i += 3) {
    const a = corner(i),
      b = corner(i + 1),
      c = corner(i + 2);
    const ordered = a <= b && a <= c ? [a, b, c] : b <= a && b <= c ? [b, c, a] : [c, a, b];
    faces.push(ordered.join(','));
  }
  return faces.sort();
}

const [raw, delivered] = await Promise.all(argv.slice(2, 4).map((path) => io.read(path)));
const shapes = (doc) =>
  new Map(
    doc
      .getRoot()
      .listNodes()
      .filter((n) => n.getMesh())
      .map((n) => [n.getName(), n]),
  );
const a = shapes(raw),
  b = shapes(delivered);
assert.equal(a.size, 61);
for (const option of ['black', 'white']) {
  assert.equal(a.get('Warden_' + option + '_Ivory')?.getExtras().watchOption, option);
}
assert.equal(b.size, a.size);
for (const [key, left] of a) {
  const right = b.get(key);
  assert.deepEqual(left.getExtras(), right.getExtras());
  assert.deepEqual(
    left
      .getSkin()
      .listJoints()
      .map((j) => j.getName()),
    right
      .getSkin()
      .listJoints()
      .map((j) => j.getName()),
  );
  const [x, y] = [left, right].map((n) => n.getMesh().listPrimitives()[0]);
  assert.equal(x.getMaterial().getName(), y.getMaterial().getName());
  assert.deepEqual(x.getMaterial().getBaseColorFactor(), y.getMaterial().getBaseColorFactor());
  const colors = new Map();
  const before = triangles(x, colors, false);
  const n = colors.size;
  const after = triangles(y, colors, true);
  assert.equal(n, colors.size, key + ' changed corner attributes');
  assert.ok(
    before.length === after.length && before.every((v, i) => v === after[i]),
    key + ' changed oriented triangles',
  );
}
log(
  'Checked material, skin, tangents and exact oriented triangle attributes for',
  a.size,
  'surfaces',
);
