// Use the toolchain already pinned with @gltf-transform/cli. A 16-bit
// position grid collapses the narrow laps and some of the loose wool.
// Preserve the original floats. Meshopt still packs the index and attribute streams.
import { createRequire } from 'node:module';
import { argv } from 'node:process';
import { log } from 'node:console';
import { access } from 'node:fs/promises';

const tools = createRequire(import.meta.resolve('@gltf-transform/cli'));
const { NodeIO } = tools('@gltf-transform/core');
const { ALL_EXTENSIONS, EXTMeshoptCompression } = tools('@gltf-transform/extensions');
const { reorder } = tools('@gltf-transform/functions');
const { MeshoptEncoder } = await import(tools.resolve('meshoptimizer'));
const [, , input, output] = argv;
if (!input || !output) throw Error('bundle.mjs tangent.glb delivery.glb');
try {
  await access(output);
  throw Error(output + ' already exists');
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.encoder': MeshoptEncoder,
});
const asset = await io.read(input);
// A narrow return can cancel opposite tangent directions on its seam.
// Restore an orthonormal frame wherever MikkTSpace could not resolve one.
function seams(primitive) {
  const tangents = primitive.getAttribute('TANGENT');
  if (!tangents) return;
  const normals = primitive.getAttribute('NORMAL');
  let count = 0;
  const n = [],
    t = [];
  for (let i = 0; i < tangents.getCount(); i++) {
    const [a, b, c] = normals.getElement(i, n);
    const [x, y, z, side] = tangents.getElement(i, t);
    const d = x * a + y * b + z * c;
    if (Math.abs(d) < 1e-4 && Math.abs(1 - Math.hypot(x, y, z)) < 1e-4) continue;
    let u = x - d * a,
      v = y - d * b,
      w = z - d * c;
    if (Math.hypot(u, v, w) < 1e-6) {
      [u, v, w] = Math.abs(c) < 0.85 ? [-b, a, 0] : [0, -c, b];
    }
    const length = Math.hypot(u, v, w);
    tangents.setElement(i, [u / length, v / length, w / length, side]);
    count++;
  }
  return count;
}

for (const mesh of asset.getRoot().listMeshes()) {
  for (const primitive of mesh.listPrimitives()) {
    const count = seams(primitive);
    if (count) log(primitive.getMaterial().getName(), count, 'repaired tangents');
  }
}

await asset.transform(reorder({ encoder: MeshoptEncoder, target: 'size' }));
asset.createExtension(EXTMeshoptCompression).setRequired(true);
await io.write(output, asset);
