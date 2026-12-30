import { BufferGeometry, Float32BufferAttribute } from 'three';
import { mulberry32 } from '../../../domain/shared/prng';

// A folded sedge, a heavier mat of fescue and some tall ripening stalks.
// The centre of a bunch stays upright. The older outer leaves bow out.
export function tuft(kind: number) {
  const next = mulberry32(32194 + 824 * kind);
  const position: number[] = [],
    stem: number[] = [],
    normal: number[] = [],
    uv: number[] = [],
    color: number[] = [],
    faces: number[] = [];
  const stalk = kind === 2;
  const count = stalk ? 7 : kind === 1 ? 29 : 23;
  for (let i = 0; i < count; i++) {
    const a = i * 2.4 + next() * 0.74;
    const c = Math.cos(a),
      s = Math.sin(a);
    const radius = next() ** 0.76;
    const height = stalk
      ? 0.39 + next() * 0.23
      : 0.337 + 0.121 * next() - 0.161 * radius + (kind === 1 ? -0.082 : 0);
    const reach = (stalk ? 0.044 : 0.058 + 0.114 * radius) + next() * (stalk ? 0.138 : 0.191);
    const twist = (next() - 0.5) * 2.79;
    const width = stalk ? 0.00175 + next() * 0.00132 : 0.00367 + next() * 0.00493;
    const bent = stalk ? 0.043 : (0.271 + 0.514 * radius) * next();
    const dry = stalk ? 1 : next() ** 2.433;
    const angle = a + 0.487 * (next() - 0.5);
    const tint = 0.721 + next() * 0.493;
    const along = stalk ? [0, 0.33, 0.71, 0.757, 0.873, 0.937, 1] : [0, 0.248, 0.547, 0.806, 1];
    const start = position.length / 3;
    for (const [j, t] of along.entries()) {
      const x = c * (radius * 0.128 + reach * t ** 1.73) + 0.034 * t * t;
      const y = -0.051 + height * (t - bent * t ** 3.41);
      const z = s * (radius * 0.128 + reach * t ** 1.73);
      const head = stalk && j >= 3;
      const w = width * (stalk ? (j === 6 ? 0.14 : head ? 2.39 : 1) : 1.04 - 0.992 * t ** 2.32);
      const phase = angle + twist * t;
      const dx = Math.sin(phase),
        dz = -Math.cos(phase);
      const n = 0.464 + 0.37 * t;
      const len = Math.hypot(n, 0.811);
      const shade = (0.164 + 0.827 * t ** 0.743) * tint;
      for (const side of [-1, 1]) {
        position.push(x + side * dx * w, y, z + side * dz * w);
        normal.push((-dz * 0.811) / len, n / len, (dx * 0.811) / len);
        const light = (side === 1 ? 0.851 : 1.12) * shade * (head ? 1.23 : 1);
        color.push(
          (0.121 + 0.105 * dry) * light,
          (0.146 + 0.061 * dry) * light,
          (0.07 + 0.043 * dry) * light,
        );
        uv.push(t, head ? 1 : dry * 0.37);
        // One lower-stem sample per blade so both edges yield together.
        stem.push(c * (radius * 0.128 + reach * 0.18), s * (radius * 0.128 + reach * 0.18));
      }
      if (j === 0) continue;
      const k = start + j * 2;
      faces.push(k - 2, k - 1, k, k, k - 1, k + 1);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  g.setAttribute('color', new Float32BufferAttribute(color, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setAttribute('stem', new Float32BufferAttribute(stem, 2));
  g.setIndex(faces);
  return g;
}
