import type { Page } from 'playwright-core';

// 투영된 탄의 반경을 기준으로 본체와 배경이 모두 화면 안에 있는 것만 측정한다.
export async function projectedShots(page: Page) {
  return page.evaluate(() => {
    const frame = window.__EOTBIT_PLAY__!.inspect();
    return frame.shots
      .filter(({ pixels: r, center: { x, y, depth } }) => {
        const margin = 1.5 * r + 4;
        return (
          depth >= -1 &&
          depth <= 1 &&
          r >= 4 &&
          x > margin &&
          x < 1280 - margin &&
          y > margin &&
          y < 720 - margin
        );
      })
      .map(({ index, black, center: { x, y }, pixels: r }) => ({ index, black, x, y, r }));
  });
}

type Points = Awaited<ReturnType<typeof projectedShots>>;
type Point = Points[number];

function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// 두 중심 사이로 다른 탄을 지나는 긴 선분은 두 발의 경계로 보지 않는다.
function adjacentWhite(points: Points) {
  const white = points.filter((p) => !p.black);
  const pairs = [];
  for (const a of white)
    for (const b of white) {
      if (a.index >= b.index) continue;
      const d = distance(a, b);
      const ratio = d / (a.r + b.r);
      if (ratio < 0.65 || ratio > 1.5) continue;
      if (white.some((c) => c !== a && c !== b && distance(a, c) + distance(c, b) < 1.08 * d))
        continue;
      pairs.push({ a, b, d, ratio });
    }
  return pairs;
}

export async function shotContrast(page: Page, points: Points) {
  return (await measureVolley(page, points, false)).samples;
}

export async function measureVolley(page: Page, points: Points, compare = true) {
  if (!points.length) return { samples: [], gaps: [] };
  const src = 'data:image/png;base64,' + (await page.screenshot()).toString('base64');
  return page.evaluate(
    async ({ points, src, pairs }) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      if (canvas.width !== 1280 || canvas.height !== 720) throw Error('720p 화면');
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(image, 0, 0);
      const data = ctx.getImageData(0, 0, 1280, 720).data;
      const samples = points.map(({ x, y, r, index, black }) => {
        let core = 0,
          outline = 0,
          bright = 0,
          rim = 0;
        const levels = [];
        const inside = [];
        for (let k = 0; k < 24; k++) {
          const a = (k * Math.PI) / 12,
            dx = Math.cos(a),
            dy = Math.sin(a);
          const radii = [r * 0.36, 1.5 * r + 2];
          for (let d = r * (black ? 0.48 : 0.7); d < r * 1.24; d += 0.5) radii.push(d);
          let red = false;
          const values = radii.map((d, j) => {
            const i = 4 * (Math.round(x + d * dx) + 1280 * Math.round(y + d * dy));
            const cr = data[i]!,
              cg = data[i + 1]!,
              cb = data[i + 2]!;
            if (j >= 2 && cr >= 158 && cr - cg >= 64 && cr - cb >= 48) red = true;
            return Math.round(0.2126 * cr + 0.7152 * cg + 0.0722 * cb);
          });
          const center = values[0]!,
            background = values[1]!;
          inside.push(center);
          levels.push(background);
          if (black) {
            // 검은 팔면체의 윤곽은 각도마다 중심과의 거리가 다르다.
            if (center < 106) core++;
            if (red) outline++;
          } else {
            const edge = Math.min(...values.slice(2));
            if (center >= 176) core++;
            if (center - background >= 44) bright++;
            if (Math.min(center, background) - edge >= 44) rim++;
            if (center - background >= 44 || Math.min(center, background) - edge >= 44) outline++;
          }
        }
        inside.sort((a, b) => a - b);
        levels.sort((a, b) => a - b);
        return {
          index,
          black,
          x: Math.round(x),
          y: Math.round(y),
          r: +r.toFixed(1),
          center: inside[12]!,
          background: levels[12]!,
          core,
          bright,
          rim,
          outline,
        };
      });
      const byIndex = new Map(samples.map((p) => [p.index, p]));
      // 중심을 잇는 선과 양옆 한 픽셀씩에서 가장 어두운 지점의 중앙값을 고른다.
      // 끝이 가려진 쌍은 경계 개선으로 세지 않는다.
      const gaps = pairs.map(({ a, b, d, ratio }) => {
        const dx = (b.x - a.x) / d;
        const dy = (b.y - a.y) / d;
        const lanes = [];
        for (let offset = -1; offset <= 1; offset++) {
          let floor = 255;
          for (let k = 0.36 * a.r; k < d - 0.36 * b.r; k += 0.5) {
            const x = Math.round(a.x + k * dx - offset * dy);
            const y = Math.round(a.y + k * dy + offset * dx);
            const i = 4 * (x + 1280 * y);
            floor = Math.min(
              floor,
              Math.round(0.2126 * data[i]! + 0.7152 * data[i + 1]! + 0.0722 * data[i + 2]!),
            );
          }
          lanes.push(floor);
        }
        lanes.sort((a, b) => a - b);
        const p = byIndex.get(a.index)!;
        const q = byIndex.get(b.index)!;
        const centers = p.core >= 16 && q.core >= 16;
        const gap = Math.min(p.center, q.center) - lanes[1]!;
        return { left: a.index, right: b.index, intersect: ratio < 1, centers, gap };
      });
      return { samples, gaps };
    },
    { points, src, pairs: compare ? adjacentWhite(points) : [] },
  );
}
