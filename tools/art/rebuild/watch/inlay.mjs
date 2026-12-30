// Blender can round the UVs of untouched bevels differently on re-export.
// Transfer only the five reworked metal surfaces to the shipped watch-v7.
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { argv } from 'node:process';

const cli = createRequire(import.meta.resolve('@gltf-transform/cli'));
const { NodeIO } = cli('@gltf-transform/core');
const { ALL_EXTENSIONS } = cli('@gltf-transform/extensions');
const { MeshoptEncoder, MeshoptDecoder } = await import(cli.resolve('meshoptimizer'));
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.decoder': MeshoptDecoder,
  'meshopt.encoder': MeshoptEncoder,
});
const [, , stock, rebuild, output] = argv;
if (!output) throw Error('inlay.mjs watch-v7.glb watch-v8.glb delivery.glb');
const [base, next] = await Promise.all([io.read(stock), io.read(rebuild)]);
const scene = (doc) => doc.getRoot().getDefaultScene();
const { edition: old, 'ibex-v7': before, ...a } = scene(base).getExtras();
const { edition, 'ibex-v8': after, ...b } = scene(next).getExtras();
assert.equal(old, 'watch-v7');
assert.equal(edition, 'watch-v8');
assert.ok(before && after);
assert.deepEqual(a, b);
scene(base).setExtras(scene(next).getExtras());

function surface(doc, name) {
  const node = doc
    .getRoot()
    .listNodes()
    .find((n) => n.getName() === name);
  const skin = node.getSkin();
  const [part] = node.getMesh().listPrimitives();
  return {
    part,
    binding: {
      surface: node.getExtras(),
      material: part.getMaterial().getName(),
      joints: skin.listJoints().map((n) => [n.getName(), n.getMatrix()]),
      inverse: skin.getInverseBindMatrices().getArray(),
      attributes: part.listSemantics().sort(),
    },
  };
}

for (const metal of ['Burnish', 'Ivory', 'Joint', 'Lip', 'Smalt']) {
  const name = 'Ibex_body_' + metal;
  const dst = surface(base, name);
  const src = surface(next, name);
  assert.deepEqual(dst.binding, src.binding, name);
  dst.part.getIndices().setArray(src.part.getIndices().getArray());
  for (const key of src.binding.attributes) {
    dst.part.getAttribute(key).setArray(src.part.getAttribute(key).getArray());
  }
}
await writeFile(output, await io.writeBinary(base), { flag: 'wx' });
