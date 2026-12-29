import { chromium } from 'playwright-core';

// 별도의 최종 점검에서만 설치된 Chrome 창을 허용한다.
export function openPlayBrowser(windowed = false) {
  const executablePath = process.env['EOTBIT_CHROMIUM'];
  return chromium.launch({
    headless: !windowed,
    args: windowed ? ['--mute-audio'] : ['--mute-audio', '--enable-gpu'],
    ...(executablePath ? { executablePath } : windowed ? { channel: 'chrome' } : {}),
  });
}
