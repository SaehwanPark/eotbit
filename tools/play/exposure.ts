import type { PlaySession } from './session';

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
