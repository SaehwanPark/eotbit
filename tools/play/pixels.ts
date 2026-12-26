import type { Page } from 'playwright-core';

// CSS·후처리·톤 매핑이 모두 적용된 720p 캡처를 다시 읽는다.
export async function readPixels(
  page: Page,
  png: Buffer,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  const rgba = await page.evaluate(
    async ({ src, x, y, width, height }) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      if (canvas.width !== 1280 || canvas.height !== 720) throw Error('1280×720 전용 표본');
      if (x < 0 || y < 0 || x + width > canvas.width || y + height > canvas.height)
        throw Error('화면 밖의 표본');
      const context = canvas.getContext('2d')!;
      context.drawImage(image, 0, 0);
      return Array.from(context.getImageData(x, y, width, height).data);
    },
    { src: 'data:image/png;base64,' + png.toString('base64'), x, y, width, height },
  );
  return (px: number, py: number, channel: number) =>
    rgba[4 * (px - x + (py - y) * width) + channel]!;
}
