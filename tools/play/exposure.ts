import type { PlaySession } from './session';
import { readPixels } from './pixels';

// 720p에서 자원·자막을 피해 화면 양옆과 가운데의 밝기를 구분한다. SDR 화면 표본이며 물리적 조도는 아니다.
export async function exposure(game: PlaySession) {
  const src = 'data:image/png;base64,' + (await game.page.screenshot()).toString('base64');
  return game.page.evaluate(async (src) => {
    const image = new Image();
    image.src = src;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(image, 0, 0);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const totals = [0, 0],
      counts = [0, 0];
    for (let y = 136; y < 504; y += 4)
      for (let x = 112; x < 1168; x += 4) {
        const side = x < 424 || x >= 856 ? 0 : 1;
        const i = (y * canvas.width + x) * 4;
        totals[side] =
          totals[side]! + 0.2126 * pixels[i]! + 0.7152 * pixels[i + 1]! + 0.0722 * pixels[i + 2]!;
        counts[side] = counts[side]! + 1;
      }
    return totals.map((v, i) => Math.round((v / counts[i]!) * 100) / 100);
  }, src);
}

// 빔 발사체의 보석 중심에서 외장이 가린 극성색을 찾는다. 배경과 탄이 겹치면 원본 화면도 함께 본다.
export async function jewelPixels(
  game: PlaySession,
  center: { x: number; y: number },
  black: boolean,
) {
  const x = Math.round(center.x) - 8;
  const y = Math.round(center.y) - 8;
  const rgb = await readPixels(game.page, await game.page.screenshot(), x, y, 17, 17);
  let count = 0;
  for (let px = x; px < x + 17; px++)
    for (let py = y; py < y + 17; py++) {
      const r = rgb(px, py, 0),
        g = rgb(px, py, 1),
        b = rgb(px, py, 2);
      if (black ? r > 164 && r > 1.5 * g : g > 182 && b > 178 && b >= r) count++;
    }
  return count;
}

// 첫밤을 앞둔 720p 본선의 산등성이. 맑은 하늘에 남은 밝은 노란색만 센다.
export async function sunPixels(game: PlaySession) {
  const rgb = await readPixels(game.page, await game.page.screenshot(), 456, 38, 368, 162);
  let count = 0;
  for (let x = 456; x < 824; x++)
    for (let y = 38; y < 200; y++) {
      const r = rgb(x, y, 0),
        g = rgb(x, y, 1),
        b = rgb(x, y, 2);
      if (r > 215 && g > 175 && r - b > 55) count++;
    }
  return count;
}
