import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { z } from 'zod';

// 외부 파일이 필요한 GLB는 빈 배포 폴더에서 재생할 수 없다.
const texture = z.object({
  bufferView: z.number().int().nonnegative(),
  mimeType: z.enum(['image/png', 'image/jpeg', 'image/ktx2']),
});
const slab = z.object({
  asset: z.object({ version: z.literal('2.0') }),
  nodes: z.array(z.object({ name: z.string(), mesh: z.number().optional() })),
  buffers: z.array(z.object({ uri: z.never().optional() })),
  images: z.array(texture).min(1).max(2),
  materials: z
    .array(
      z.object({
        pbrMetallicRoughness: z.object({
          baseColorTexture: z.object({ index: z.number() }),
          metallicFactor: z.literal(0),
        }),
      }),
    )
    .length(1),
  animations: z.never().optional(),
  skins: z.never().optional(),
});

for (const path of process.argv.slice(2)) {
  const file = await readFile(path);
  assert(file.length <= 256 * 1024 && file.readUInt32LE(8) === file.length);
  assert.equal(file.toString('ascii', 0, 4), 'glTF');
  assert.equal(file.readUInt32LE(4), 2);
  assert.equal(file.toString('ascii', 16, 20), 'JSON');
  const data = slab.parse(JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12))));
  assert(data.nodes.some((node) => node.name === 'Slab' && node.mesh !== undefined));
  console.log(
    path,
    file.length,
    data.images.map((image) => image.mimeType),
  );
}
