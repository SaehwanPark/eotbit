import type { Terrain } from '../../../domain/world/terrain';
import { centreZ, noiseField, ramp } from './range';

// Border rows are shared with the neighbouring metre tiles. The usable
// plane, all props and both margins of the road remain simulation-owned.
export const south = 26,
  north = -259;
export const inPass = (z: number) => z > north && z < south;
export const onset = (z: number) => ramp(north, north + 17, z) * ramp(south, south - 18, z);
export const viewOfPass = (z: number) => ramp(-288, -239, z) * ramp(53, 14, z);
// Courses lost first at the entrance, the patrol and the old wall.
export const brokenCourses = [9, -41, -112] as const;
export const dial = 2.127;
export const stepRadius = 3.21;
export const plinth = 4.26;

// The existing pavement continues under the two lower courses. Cut a bed
// for them without moving the walkable plane or re-seeding the field.
export function bedding(x: number, z: number) {
  const r = Math.hypot(x, z - centreZ);
  return 0.064 * ramp(dial - 0.4, dial, r) * ramp(plinth + 0.38, plinth + 0.09, r);
}
const hill = noiseField(716);
const stems = noiseField(7731);
const marl = noiseField(75451);

// The jambs open onto a broad, broken floor. The east shoulder runs
// further towards the entrance, the west towards the far exit. Neither
// edge follows the circular combat boundary or the rings on the dial.
function forecourt(x: number, z: number) {
  const d = z - centreZ;
  if (d < -22 || d > 24) return Infinity;
  const side = Math.abs(x - 0.09 * d);
  const lip = Math.max(
    side - 15.6,
    0.52 * side + d - 22.1,
    0.48 * side - d - 17.1,
    0.81 * side + 0.67 * Math.abs(d) - 17.6,
  );
  const broken = 1.28 * hill(x * 0.18, z * 0.23) + 0.69 * marl(x * 0.51, z * 0.46);
  return Math.max(lip - broken, Math.hypot(x, d) - 20.1);
}

// Broad transverse courses give way to individual loose flags at the
// verges. Keep the bed under all three fitted tiers intact.
export function courseWeight(x: number, z: number) {
  return ramp(0.65, -2.7, forecourt(x, z)) * ramp(plinth + 0.3, 7, Math.hypot(x, z - centreZ));
}

export function paving(x: number, z: number) {
  const width = 2.296 + 0.783 * hill(x * 0.14, z * 0.24) + 0.269 * marl(x * 0.69, z * 0.611);
  const circle =
    Math.hypot(x, z - centreZ) -
    8.21 -
    2.093 * hill(x * 0.122, z * 0.163) -
    1.253 * marl(x * 0.244, z * 0.241);
  // The first stones fan out at the shrine, then narrow into a worn
  // channel. At the first patrol the east edge opens onto the existing fork.
  const start = Math.hypot(x * 0.92, z - 1.4) - 5.18 + 1.51 * hill(x * 0.29, z * 0.31);
  const court = Math.hypot(x * 0.91, z + 54) - 8.23 + 1.87 * marl(x * 0.177, z * 0.23);
  const branch = Math.max(Math.abs(36 - Math.abs(z + 90) - x * 0.759) - 1.62, x - 12.5, -x);
  const neck = ramp(-123, -81, z) * (0.322 * marl(x * 0.47, z * 0.079) - 0.08);
  const lane = Math.abs(x + neck) - width;
  const fork = Math.hypot(x, z + 126) - 10.5 + 1.436 * hill(x * 0.22, z * 0.236);
  const ford = Math.hypot(x, z + 246) - 6.97 + 1.105 * marl(x * 0.4, z * 0.138);
  return Math.min(start, court, branch, circle, lane, fork, ford, forecourt(x, z));
}

export function sward(x: number, z: number) {
  const gap = paving(x, z);
  const turf =
    0.46 * stems(0.778 * x, 0.732 * z) +
    0.64 * hill(x * 0.399, z * 0.493) +
    0.23 * marl(1.737 * x, 1.696 * z);
  return ramp(-1.26, 0.9, gap + 0.73 * turf) * ramp(-0.581, 0.512, turf);
}

export function grade(terrain: Terrain, x: number, z: number) {
  const y = terrain.getTerrainHeight(x, z);
  const edge = terrain.edgeDistance(x, z);
  const fall = ramp(1.42, 5.64, edge);
  const lip = hill(x * 0.485, z * 0.477) * 0.184 + marl(x * 1.828, z * 1.317) * 0.127;
  const worn = ramp(1.16, 2.88, edge);
  return y + lip * worn - fall * (2.43 + 0.992 * hill(x * 0.216, z * 0.296));
}
