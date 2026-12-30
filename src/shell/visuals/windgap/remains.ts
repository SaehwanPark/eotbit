import { mulberry32 } from '../../../domain/shared/prng';
import { walkMargin } from '../../../domain/world/connections';
import type { Terrain } from '../../../domain/world/terrain';
import type { Field } from '../../../simulation/field/field';
import { grade, inPass, north, onset, paving, south, sward } from './banks';
import type { Shape } from './mineral';
import { noiseField, ramp, turn } from './range';

export interface Fragment {
  shape: Shape;
  x: number;
  z: number;
  y: number;
  radius: number;
  height: number;
  yaw: number;
}

// The two triangles in every terrain cell can each vary by up to one
// metre on either axis. Keep the entire leaning crown outside the margin.
export function beyond(terrain: Terrain, x: number, z: number, radius: number) {
  return terrain.edgeDistance(x, z) > walkMargin + Math.SQRT2 * radius + 0.012;
}

// Occupied ground is authoritative. A broken outcrop inherits the same
// centre, height and outer radius as the obstacle. Nothing is re-rolled.
export function obstacles({ layout, terrain, traversal }: Field) {
  const out: Fragment[] = [];
  const uprights = ['Jamb', 'Stump', 'Standing'] as const;
  let stone = 0;
  for (const p of layout.props) {
    if (!inPass(p.z) || traversal.gap(p)) continue;
    const { x, z, radius, height, yaw } = p;
    const shape = p.pillar
      ? uprights[stone++ % 3]!
      : height / radius > 1.26
        ? 'Split'
        : yaw < 1.49
          ? 'Fallen'
          : 'Shoulder';
    out.push({ x, z, y: grade(terrain, x, z) - 0.013, radius, height, yaw, shape });
  }
  return out;
}

// Traversal past the two jambs remains open to the sky. The ravine
// continues below the broken pillars instead of cutting off their bases.
export function monuments(terrain: Terrain) {
  const clusters: readonly (readonly [Shape, number, number, number, number, number])[] = [
    ['Jamb', -7.04, -167.24, 1.08, 4.53, 0.69],
    ['Standing', 7.19, -167.51, 1.18, 3.954, 3.863],
    ['Stump', 8.63, -166.21, 0.842, 1.468, 3.184],
    ['Notch', -6.59, -157.18, 0.85, 3.62, -0.089],
    ['Stump', 6.51, -153.96, 0.73, 1.683, 1.158],
    ['Standing', -16.13, -172.83, 0.958, 2.32, 0.134],
    ['Leaning', 24.41, -196.34, 0.914, 3.84, 0.341],
    // The broken course falls away towards the crossing. Keep the feet
    // and radii that seed the loose stone and grass along the road.
    ['Jamb', 11.84, -213.96, 1.084, 0.64, -0.291],
    ['Leaning', 13.68, -212.63, 0.71, 0.89, -0.51],
    ['Leaning', -18.84, -208.14, 1.09, 0.75, -2.71],
    ['Standing', -6.92, -225.33, 0.902, 0.57, -0.916],
    ['Leaning', 8.43, -234.12, 0.964, 0.54, 2.79],
    ['Stump', -14.76, -245.12, 1.07, 0.68, -1.08],
    ['Notch', 14.76, -243.64, 1.17, 0.58, 2.716],
    ['Leaning', -13.74, -141.36, 0.83, 2.13, 0.31],
    // The caps of the buried course lean into the same prevailing wind.
    // Keep the opening to the right of the patrol and its return leg clear.
    ['Leaning', -7.85, -11.59, 0.948, 3.31, -0.327],
    ['Stump', 8.41, -14.03, 0.862, 1.43, 2.193],
    ['Standing', -6.72, -32.27, 0.804, 2.51, -0.506],
    ['Notch', 6.95, -34.81, 0.626, 1.42, 2.297],
    ['Leaning', -16.93, -60.47, 1.14, 3.61, -0.692],
    ['Jamb', -7.41, -74.18, 0.881, 3.75, -0.511],
    ['Stump', -8.63, -73.27, 0.706, 1.84, -0.346],
    ['Notch', 7.21, -82.17, 0.759, 2.17, 1.708],
    ['Standing', 6.87, -98.94, 0.719, 2.86, 0.161],
    ['Leaning', -7.35, -102.68, 0.82, 2.53, -0.243],
  ];
  const out: Fragment[] = [];
  for (const [shape, x, z, radius, crest, yaw] of clusters) {
    if (!beyond(terrain, x, z, radius)) continue;
    const y = Math.min(-0.125, grade(terrain, x, z) - 0.071);
    out.push({ shape, x, z, radius, height: crest - y, yaw, y });
  }
  // Wedges of the old retaining course lean against the foot. They
  // have a lower silhouette than the markers and stop at the same margin.
  for (const p of out.slice()) {
    for (const sign of [-1, 1]) {
      const radius = sign === 1 ? 0.748 : 0.573;
      const z = p.z + sign * 1.287;
      const x = p.x + Math.sign(p.x) * 0.042;
      if (!beyond(terrain, x, z, radius)) continue;
      const y = Math.min(-0.146, grade(terrain, x, z) - 0.137);
      const top = Math.min(sign === 1 ? 0.375 : 0.821, p.y + p.height - 0.17);
      out.push({
        shape: sign === 1 ? 'Shelf' : 'Split',
        x,
        z,
        radius,
        height: top - y,
        yaw: p.yaw + 1.47 * sign,
        y,
      });
    }
  }
  return out;
}

function outlying(terrain: Terrain, blocks: Fragment[]) {
  const next = mulberry32(70163),
    flake = noiseField(1821);
  function fall(x: number, z: number, r: number, top: number) {
    if (!beyond(terrain, x, z, r)) return;
    const y = Math.min(grade(terrain, x, z) - Math.min(0.461, r * 0.17), top - r * 0.324);
    const shape = next() < 0.49 ? 'Fallen' : next() < 0.54 ? 'Split' : 'Shoulder';
    blocks.push({ shape, x, z, y, radius: r, height: top - y, yaw: turn * next() });
  }
  // Broken faces cap a few high shelves. The ray of the road must remain
  // open even where the arena touches the narrow approach.
  for (let z = north + 4; z < south - 3; z += 0.48 + next() * 0.964) {
    for (const side of [-1, 1]) {
      const k = next();
      const r = 0.456 + 1.394 * k;
      let width = 1.2;
      while (width < 37 && !beyond(terrain, side * width, z, r)) width += 0.23;
      if (width >= 37) continue;
      const x = side * (width + next() * 0.284);
      const high = flake(x * 0.188, z * 0.17);
      const cap = high * 0.692 + 0.263 * flake(x * 1.46, z * 0.86);
      if (next() > 0.84 + high * 0.35) continue;
      fall(x, z, r, cap - 0.174 + 0.519 * next());
      if (high > 0.077)
        fall(x + side * (0.622 + next() * 1.231), z + next() * 1.42, r + next() * 1.38, cap - 1.06);
    }
  }
}

export function debris(field: Field) {
  const { terrain } = field;
  const next = mulberry32(field.layout.masterSeed ^ 327551);
  const pieces: Fragment[] = [...obstacles(field), ...monuments(terrain)];
  outlying(terrain, pieces);
  function flake(x: number, z: number, r: number) {
    const edge = terrain.edgeDistance(x, z);
    if (edge > 3.919 || !inPass(z)) return;
    const high = beyond(terrain, x, z, r);
    const h = (0.231 + next() * 0.34) * r;
    const reveal = high ? Math.min(h * 0.824, 0.69) : Math.min(0.057, h * 0.671);
    const show = r > 0.5 ? 'Shelf' : r > 0.28 ? 'Slate' : next() < 0.43 ? 'Chip' : 'Talus';
    const y = grade(terrain, x, z) - 0.007 + reveal - h;
    pieces.push({ shape: show, x, z, y, radius: r, height: h, yaw: turn * next() });
  }
  // Broad flakes lie almost flush in the turf. Their mass is
  // underground rather than compressed into a paper-thin silhouette.
  for (let i = 0; i < 14 * (south - north); i++) {
    const x = (next() - 0.5) * 48,
      z = north + 3 + next() * (south - north - 6);
    if (terrain.edgeDistance(x, z) > 2.1 || paving(x, z) < 0.261) continue;
    const r = 0.173 + next() ** 2.889 * 0.921;
    flake(x, z, r);
    if (r > 0.49) flake(x + r * 0.54, z + r * 0.38, r * 0.617);
  }
  for (const rock of pieces.filter((p) => p.height > 0.47)) {
    if (rock.y < -3.3) continue;
    const phase = turn * next();
    for (let i = 0; i < 7; i++) {
      const angle = phase + next() * 4.39;
      const size = rock.radius * (0.525 + next() * 1.331);
      flake(
        rock.x + size * Math.sin(angle),
        rock.z + size * Math.cos(angle),
        0.081 + 0.75 * next() ** 2,
      );
    }
  }
  for (let i = 0; i < 92 * (south - north); i++) {
    const z = north + next() * (south - north),
      x = (next() - 0.5) * 54;
    const gap = paving(x, z);
    const likely = ramp(-0.65, 0.448, gap) * ramp(2.5, 0.097, gap) + 0.236 * sward(x, z);
    if (next() > 0.579 * likely * onset(z)) continue;
    const r = 0.051 + 0.282 * next() ** 2.13;
    flake(x, z, r);
    flake(x + next() * 0.25, z + next() * 0.248, r * 0.51);
  }
  // Broad broken lips below the two headlands. Widen only the deeply
  // buried returns, clear of both the grass roots and the playable edge.
  for (const [shape, x, z, foot, span, crest, yaw] of [
    ['Standing', -16.2, -212.68, 1.32, 2.1, 0.92, -1.26],
    ['Stump', 20.82, -208.64, 1.08, 2.36, 1.29, 0.61],
    ['Split', -14.88, -213.84, 1.03, 2.22, 0.61, 0.324],
    ['Fallen', 19.26, -209.91, 1.1, 2.04, 0.45, -0.492],
  ] as const) {
    if (!beyond(terrain, x, z, foot)) continue;
    const y = grade(terrain, x, z) - 0.094;
    const radius = y < -2.21 && beyond(terrain, x, z, span) ? span : foot;
    pieces.push({ shape, x, z, radius, height: crest - y, yaw, y });
  }
  return pieces;
}
