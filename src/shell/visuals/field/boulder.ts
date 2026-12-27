import { createNoise3D } from 'simplex-noise';
import { Color, Float32BufferAttribute, IcosahedronGeometry, Vector3 } from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../../../domain/shared/prng';

// 둥근 밑돌을 기운 절리로 잘라 큰 면을 남긴 뒤 층을 따라 한두 곳만 깊이 깎는다.
// 굵은 균열과 잘게 깨진 모서리가 같은 실루엣에 반복되지 않도록 원석마다 축을 바꾼다.
export function boulder(seed: number, form: 'slab' | 'crag' | 'shard') {
  const random = mulberry32(seed);
  const noise = createNoise3D(random);
  const slab = form === 'slab';
  const rock = new IcosahedronGeometry(1, form === 'shard' ? 3 : 11);
  const vertices = rock.getAttribute('position');
  const colors = new Float32BufferAttribute(vertices.count * 3, 3);
  const cut = (x: number, y: number, z: number, distance: number) =>
    new Vector3(x, y, z).normalize().divideScalar(distance);
  const slope = slab ? -0.23 : random() * 0.5 + 0.13;
  const planes = [
    cut(slab ? slope : 0.48, 1, -0.17, slab ? 0.56 : 0.83),
    cut(-0.3, 0.86, 0.74, slab ? 0.63 : 0.74),
    cut(-1, slope, 0.26, slab ? 0.81 : 0.67),
    cut(0.93, -0.21, 0.31, slab ? 0.87 : 0.62),
    cut(-0.52, 0.19, -0.94, 0.82),
    cut(0.55, 0.59, -0.77, slab ? 0.68 : 0.73),
    cut(0.14, -1, -0.25, 0.76),
    cut(0.04, 0.19, 0.99, slab ? 0.66 : 0.74),
  ];
  const p = new Vector3(),
    color = new Color();
  const seam = random() * 0.51 - 0.23;
  for (let i = 0; i < vertices.count; i++) {
    p.fromBufferAttribute(vertices, i);
    const { x, y, z } = p;
    let plane = 0.87;
    for (const normal of planes) plane = Math.max(plane, p.dot(normal));
    const ledge = y + x * slope - 0.16 * z + 0.07 * noise(x * 2, y, z * 2);
    const split = Math.max(0, 1 - Math.abs(ledge - seam) / 0.12);
    const chip = noise(4 * x, 6 * ledge, 4 * z);
    // 기울어진 넓은 판과 두 갈래로 갈라진 높은 돌을 같은 얼룩으로 둥글리지 않는다.
    const exposed = Math.max(0, 1 - Math.abs(x + 0.24 * z + 0.13 * chip - 0.21) / 0.21);
    const cleft = slab ? 0 : exposed * Math.max(0, y + 0.17) * 0.28;
    const wear = noise(x * 1.5, y * 2, z * 1.5) * 0.036 + 0.021 * chip;
    p.multiplyScalar(1 / plane + wear - split * (0.1 + 0.069 * noise(2 * x, 1, 2 * z)) - cleft);
    if (slab) p.y -= 0.105 * Math.max(0, Math.min(1, 6 * (x + 0.18 * z))) * Math.max(0, y);
    vertices.setXYZ(i, p.x, p.y, p.z);
    const lichen = Math.max(0, y - 0.24) * (0.63 + 0.32 * chip);
    color
      .setRGB(1 - 0.09 * lichen, 1 + 0.08 * lichen, 1 - 0.23 * lichen)
      .multiplyScalar((0.78 + 0.24 * y) * (1 - 0.53 * split - 1.35 * cleft + 0.085 * chip));
    colors.setXYZ(i, color.r, color.g, color.b);
  }
  rock.setAttribute('color', colors);
  return toCreasedNormals(rock, 0.46);
}
