import { createNoise2D } from 'simplex-noise';
import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Mesh,
  MeshStandardMaterial,
  type Texture,
} from 'three';
import { mulberry32 } from '../../../domain/shared/prng';
import type { Field } from '../../../simulation/field/field';

function smooth(value: number) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

// 보행 격자와 별개인 원경이다. 길에서 12m 이내는 골짜기보다 낮게 깎아 시야를 보존한다.
export function ridges(field: Field, stone: Texture) {
  const { terrain, layout } = field;
  const noise = createNoise2D(mulberry32(layout.terrainSeed ^ 0x48776a));
  const end = terrain.minZ;
  const geometry = new BufferGeometry();
  const points = [],
    uv = [],
    colors = [],
    indices = [];
  const tint = new Color();
  const width = Math.ceil((terrain.maxX - terrain.minX + 300) / 3),
    step = 3;
  let row = 0;
  for (let z = end - 189; z <= terrain.maxZ + 150; z += step, row++) {
    for (let j = 0; j < width; j++) {
      const x = terrain.minX - 150 + step * j;
      const edge = terrain.edgeDistance(x, z);
      const range = Math.max(Math.abs(x), z, end - z);
      const rim = noise(x / 38, z / 54);
      const crag = 1 - Math.abs(noise(x / 21, z / 30));
      const ledge = 1 - Math.abs(noise(x / 8, z / 19));
      const height = 18 + rim * 7 + crag * 5 + ledge * 2 + noise(x / 6, z / 6) * 2.6;
      const wall = smooth((range - 40 + 6 * rim) / 29) * smooth((edge - 12) / 4);
      const y = -19 + height * wall;
      points.push(x, y, z);
      uv.push((x + 0.24 * y) / 12, (z - y * 0.72) / 12);
      tint
        .setHex(y > 11 && ledge > 0.48 ? 0x96a48c : 0x6d8191)
        .multiplyScalar((0.38 + crag * 0.47 + ledge * 0.31) * (0.79 + 0.21 * noise(x / 6, z / 3)));
      colors.push(tint.r, tint.g, tint.b);
      if (j && row) {
        const i = row * width + j;
        indices.push(i - width - 1, i - 1, i - width, i - width, i - 1, i);
      }
    }
  }
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return new Mesh(
    geometry,
    new MeshStandardMaterial({ map: stone, vertexColors: true, roughness: 1 }),
  );
}
