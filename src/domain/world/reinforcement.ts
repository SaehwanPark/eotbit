import { entityId } from '../shared/units';
import type { Site } from './graph';
import type { Spawn } from './placement';

// 기존 편대의 바깥쪽에 한 줄씩 배치한다. 장식과 적의 난수열을 더 소비하지 않는다.
export function reinforcements(base: readonly Spawn<Site>[], total: number) {
  const extra: Spawn<Site>[] = [];
  const first = base[0]?.site;
  const sites = [...new Set(base.map((s) => s.site))].filter((site) => site !== first);
  const goal = Math.round(total / 12);
  for (let round = 0; round < 3 && extra.length < goal * 3; round++) {
    for (const site of sites) {
      if (extra.length >= goal * 3) break;
      const local = [...base, ...extra].filter((s) => s.site === site);
      const lead = local.find((s) => local.filter((t) => t.polarity === s.polarity).length < 9);
      if (!lead) continue;
      const group = 100 + extra.length / 3;
      const row = local.filter((s) => s.polarity === lead.polarity).length / 3;
      const trio = local.filter((s) => s.group === lead.group);
      for (const source of trio) {
        const dx = source.x - site.x,
          dz = source.z - site.z;
        const scale = (site.flatRadius * (0.36 + 0.18 * row)) / Math.hypot(dx, dz);
        extra.push({
          ...source,
          x: site.x + dx * scale,
          z: site.z + dz * scale,
          id: entityId(400 + extra.length),
          group,
        });
      }
    }
  }
  return extra;
}
