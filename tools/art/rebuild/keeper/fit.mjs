// Fit only the two Windgap cuts. Keep the shipped rigid surfaces, atlas,
// split UVs and tangent frames byte-for-byte, including the legacy feet.
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { readFileSync, writeFileSync } from 'node:fs';
import { argv } from 'node:process';

function read(path) {
  const file = readFileSync(path);
  const len = file.readUInt32LE(12);
  const doc = JSON.parse(file.toString('utf8', 20, 20 + len));
  const bin = file.subarray(28 + len);
  assert.equal(doc.buffers[0].byteLength, bin.length);
  return { doc, bin };
}

const base = read(argv[2]);
const layer = read(argv[3]);
const dst = base.doc;
const src = layer.doc;
const chunks = [base.bin];
const views = new Map();

function append(id) {
  const accessor = src.accessors[id];
  const view = src.bufferViews[accessor.bufferView];
  if (!views.has(accessor.bufferView)) {
    assert.equal(view.buffer, 1);
    const ext = view.extensions.EXT_meshopt_compression;
    assert.equal(ext.buffer, 0);
    const { byteOffset: start, byteLength: size } = ext;
    chunks.push(layer.bin.subarray(start, start + size), Buffer.alloc(-size & 3));
    ext.byteOffset = dst.buffers[0].byteLength;
    dst.buffers[0].byteLength += (size + 3) & ~3;
    view.byteOffset = dst.buffers[1].byteLength;
    dst.buffers[1].byteLength += (view.byteLength + 3) & ~3;
    views.set(accessor.bufferView, dst.bufferViews.push(view) - 1);
  }
  return dst.accessors.push({ ...accessor, bufferView: views.get(accessor.bufferView) }) - 1;
}

for (const name of ['FootEast', 'FootWest']) {
  const pivot = dst.nodes.find((n) => n.name === name);
  const mount = src.nodes.find((n) => n.name === name);
  assert.deepEqual(pivot.translation, mount.translation);
  const parts = dst.meshes[pivot.mesh].primitives;
  assert(!parts.some((p) => p.extras?.windgapFoot));
  const [cut] = src.meshes[mount.mesh].primitives;
  const material = dst.materials.findIndex((m) => m.name === 'Gate.Basalt');
  assert(material >= 0 && src.materials[cut.material].name === 'Gate.Basalt');
  const attributes = {};
  for (const [key, id] of Object.entries(cut.attributes)) attributes[key] = append(id);
  assert(attributes.TANGENT && attributes.TEXCOORD_0 && attributes.COLOR_0);
  parts.push({
    attributes,
    material,
    indices: append(cut.indices),
    mode: 4,
    extras: { windgapFoot: true },
  });
}

const json = Buffer.from(JSON.stringify(dst));
const pad = Buffer.alloc(-json.length & 3, 32);
const header = Buffer.alloc(20);
const data = Buffer.alloc(8);
const len = json.length + pad.length;
const bytes = dst.buffers[0].byteLength;
header.write('glTF');
header.writeUInt32LE(2, 4);
header.writeUInt32LE(28 + len + bytes, 8);
header.writeUInt32LE(len, 12);
header.write('JSON', 16);
data.writeUInt32LE(bytes, 0);
data.write('BIN', 4);
const result = Buffer.concat([header, json, pad, data, ...chunks]);
assert.equal(result.length, header.readUInt32LE(8));
writeFileSync(argv[4], result, { flag: 'wx' });
