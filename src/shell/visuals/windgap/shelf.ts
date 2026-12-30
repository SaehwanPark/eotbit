import { BufferGeometry, Float32BufferAttribute, Group, Mesh, type Texture } from 'three';
import type { Terrain } from '../../../domain/world/terrain';
import { dial, grade, north, onset, paving, south, sward } from './banks';
import { pools } from './pools';
import { daisShade } from './penumbra';
import { flags } from './flags';
import { apron } from './gravel';
import { moor } from './moor';
import { rain } from './rain';
import { FlagBed, shelter } from './roots';
import type { Fragment } from './remains';
import { centreZ, ramp } from './range';
import type { PavingMaps } from './mineral';

// Interpolate the coarser, one-metre edge exactly on both seams.
function earth(terrain: Terrain, shade: ReturnType<typeof shelter>) {
  const p: number[] = [],
    color: number[] = [],
    tex: number[] = [],
    indices: number[] = [];
  const ticks: number[] = [];
  for (let x = terrain.minX; x < terrain.maxX; x += x >= -31 && x < 31 ? 0.25 : 1) ticks.push(x);
  ticks.push(terrain.maxX);
  const stride = ticks.length;
  for (let z = north; z <= south; z += 0.25) {
    const amount = onset(z);
    for (let i = 0; i < stride; i++) {
      const x = ticks[i]!;
      const turf = sward(x, z);
      const corner = terrain.edgeDistance(x, z);
      const seam = paving(x, z);
      const low = Math.floor(x);
      const old =
        amount === 1
          ? 0
          : grade(terrain, low, z) * (low + 1 - x) + grade(terrain, low + 1, z) * (x - low);
      const groove = ramp(0.4, 0, Math.abs(Math.hypot(x, z - centreZ) - dial - 0.095));
      const soil = grade(terrain, x, z) - 0.023 + 0.016 * turf - 0.024 * groove;
      const h = old * (1 - amount) + soil * amount;
      p.push(x, h, z);
      tex.push(x / 1.84, -z / 1.84 + h * 0.343);
      const wet = ramp(1.61, -1.62, seam);
      const stone = ramp(0.47, 4, corner);
      const base = (1 - 0.45 * wet - 0.26 * turf) * (0.85 - 0.47 * stone) * shade(x, z);
      color.push(
        base * (0.91 - 0.32 * turf),
        base * (1 + 0.14 * turf),
        base * (0.957 - 0.48 * turf + 0.197 * stone),
      );
      if (z !== north && i !== 0) {
        const k = p.length / 3 - 1;
        indices.push(k - stride - 1, k - 1, k - stride, k - stride, k - 1, k);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(p, 3));
  g.setAttribute('color', new Float32BufferAttribute(color, 3));
  g.setAttribute('uv', new Float32BufferAttribute(tex, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

export function ground(
  terrain: Terrain,
  maps: PavingMaps,
  environment: Texture,
  pieces: Fragment[],
) {
  const bed = new FlagBed(),
    shade = shelter(pieces);
  const patch = new Group();
  const deposit = moor();
  const soil = new Mesh(earth(terrain, shade), rain(maps.soil, environment, true, deposit.texture));
  const chips: Fragment[] = [];
  const slabs = new Mesh(
    flags(terrain, bed, chips),
    rain(maps.slate, environment, false, deposit.texture),
  );
  soil.receiveShadow = slabs.receiveShadow = true;
  apron(terrain, bed, chips);
  const film = pools(environment);
  patch.add(soil, slabs, film.water);
  const cast = daisShade(slabs.material, film.water.material);
  return { patch, bed, shade, chips, cast, moor: deposit, update: film.update };
}
