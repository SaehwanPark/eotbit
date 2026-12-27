import type { Page } from 'playwright-core';

type Screen = { x: number; y: number; depth: number };

// 56개 고리 정점 각각의 ±3px에서 실제 금색과 쳐내기 직전의 밝은 노랑을 구분한다. 화면 밖의 호는 따로 남긴다.
export async function ringCoverage(page: Page, rims: Screen[][]) {
  const png = await page.screenshot();
  return page.evaluate(
    async ({ src, rims }) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext('2d', { willReadFrequently: true })!;
      context.drawImage(image, 0, 0);
      return rims.map((rim) => {
        const mask: string[] = [];
        let visible = 0,
          gold = 0,
          pale = 0;
        for (const p of rim) {
          mask.push('-');
          const x = Math.round(p.x),
            y = Math.round(p.y);
          if (
            x < 3 ||
            x >= image.width - 3 ||
            y < 3 ||
            y >= image.height - 3 ||
            p.depth < 0 ||
            p.depth > 1
          )
            continue;
          visible++;
          const pixels = context.getImageData(x - 3, y - 3, 7, 7).data;
          let warm = false,
            flash = false;
          for (let i = 0; i < pixels.length; i += 4) {
            const r = pixels[i]!,
              g = pixels[i + 1]!,
              b = pixels[i + 2]!;
            if (r > 184 && g > 112 && r - b > 60 && g - b > 32) warm = true;
            if (r > 226 && g > 208 && r >= g - 4 && r - b > 17 && g - b > 14) flash = true;
          }
          mask[mask.length - 1] = warm || flash ? '1' : '0';
          if (warm) gold++;
          else if (flash) pale++;
        }
        return { visible, gold, pale, mask: mask.join('') };
      });
    },
    { src: 'data:image/png;base64,' + png.toString('base64'), rims },
  );
}
