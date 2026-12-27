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

export async function shotContrast(page: Page, points: Awaited<ReturnType<typeof projectedShots>>) {
  if (!points.length) return [];
  const src = 'data:image/png;base64,' + (await page.screenshot()).toString('base64');
  return page.evaluate(
    async ({ points, src }) => {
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
      return points.map(({ x, y, r, index, black }) => {
        let core = 0,
          outline = 0,
          bright = 0,
          rim = 0;
        const levels = [];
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
        levels.sort((a, b) => a - b);
        return {
          index,
          black,
          x: Math.round(x),
          y: Math.round(y),
          r: +r.toFixed(1),
          background: levels[12]!,
          core,
          bright,
          rim,
          outline,
        };
      });
    },
    { points, src },
  );
}
