import { generatorVersion, referenceSeed } from '../world/graph';
import { planHighland } from '../world/highland';
import { plainVersion, type Journey } from './journey';

// 저장 스키마 검증을 통과한 기존 회차만 이관한다. 지급은 실제 회수 시점에 한 번 한다.
export function migrate(data: Journey): Journey {
  if (data.generatorVersion === generatorVersion || data.generatorVersion === plainVersion)
    return data;
  const next = { ...data, generatorVersion };
  const { echo } = data;
  if (!echo) return next;
  const { graph, terraces, props } = planHighland(data.seed);
  const sameRoute =
    data.generatorVersion === 4 || (data.generatorVersion === 3 && data.seed === referenceSeed);
  if (sameRoute) {
    for (const t of terraces) {
      const { site } = t;
      if (Math.hypot(echo.x - site.x, echo.z - site.z) > site.flatRadius + 2) continue;
      // 회전한 다리는 같은 전투장의 같은 층으로 옮긴다. 새 벽과 겹치면 중앙을 비워 둔다.
      if (echo.layer) return { ...next, echo: { ...echo, x: t.x, z: t.z } };
      if (
        Math.hypot(echo.x - t.x, echo.z - t.z) < 8 ||
        props.some((p) => Math.hypot(echo.x - p.x, echo.z - p.z) < p.radius + 0.45)
      )
        return { ...next, echo: { ...echo, x: site.x, z: site.z } };
    }
    return next;
  }
  const { x, z } = graph.main.find((s) => s.kind === data.checkpoint)!;
  return { ...next, echo: { x, z, amount: echo.amount } };
}
