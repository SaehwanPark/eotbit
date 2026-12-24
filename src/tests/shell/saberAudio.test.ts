import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { saberCues } from '../../shell/audio/cues';

function pcm(name: string, ms: number) {
  const wav = readFileSync(`public/saber/${name}.wav`);
  expect(wav.toString('ascii', 36, 40)).toBe('data');
  expect(wav.readUInt16LE(22)).toBe(1);
  expect(wav.readUInt32LE(24)).toBe(48000);
  expect(wav.readUInt16LE(34)).toBe(16);
  const samples = new Int16Array(wav.buffer, wav.byteOffset + 44, (wav.length - 44) / 2);
  expect(samples.length, name).toBe(ms * 48);
  expect(samples.some((n) => n !== 0)).toBe(true);
  return samples;
}

it('각 빛칼 배포 음원의 재생 길이가 채널 점유 시간과 일치한다', () => {
  for (const [name, [ms]] of Object.entries(saberCues)) pcm(name, ms);
});

it('두 험 모두 2초 반복 경계의 표본 차이가 최대 진폭의 1% 이내다', () => {
  for (const color of ['white', 'black']) {
    const samples = pcm(color + '-hum', 2000);
    expect(Math.abs(samples.at(-1)! - samples[0]!) / 32768).toBeLessThan(0.01);
  }
});

it.each([
  ['snap', 100],
  ['rise', 100],
  ['slam', 150],
] as const)('%s의 10ms 평균 제곱 음량은 첫 판정인 %ims에 가장 크다', (cue, peak) => {
  const samples = pcm(cue, saberCues[cue][0]);
  const blocks = [];
  for (let offset = 0; offset < samples.length; offset += 480) {
    const block = samples.subarray(offset, offset + 480);
    blocks.push(block.reduce((sum, value) => sum + value * value, 0) / block.length);
  }
  expect(blocks.indexOf(Math.max(...blocks)) * 10).toBe(peak);
});

// 350Hz 2차 고역 통과 필터를 거친 배포 PCM에서만 음량을 잰다. 실제 출력이나 파일은 만들지 않는다.
function filtered(name: keyof typeof saberCues) {
  const [ms, , , gain] = saberCues[name];
  const samples = pcm(name, ms);
  const k = Math.tan((Math.PI * 350) / 48000);
  const d = 1 + Math.SQRT2 * k + k * k;
  let x1 = 0,
    x2 = 0,
    y1 = 0,
    y2 = 0;
  return Float64Array.from(samples, (raw) => {
    const x = (gain * raw) / 32768;
    const y = (x - 2 * x1 + x2 - 2 * (k * k - 1) * y1 - (1 - Math.SQRT2 * k + k * k) * y2) / d;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    return y;
  });
}

it.each([
  ['snap', 100],
  ['rise', 100],
  ['slam', 150],
] as const)(
  '%s의 첫 접촉에서 저역을 줄여도 반발·절단이 각각 허공보다 4dB 이상 크다',
  (cue, peak) => {
    const swing = filtered(cue);
    const burst = cue === 'slam' ? filtered('burst') : null;
    const cool = cue === 'slam' ? filtered('cool') : null;
    for (const [name, start] of [
      ['rebound', 40],
      ['sear', 130],
    ] as const) {
      const contact = filtered(name);
      let hit = 0,
        miss = 0;
      // 반발 초반과 절단 후반의 50ms. 3격 빗나감의 냉각은 판정 시작 6틱 뒤다.
      for (let i = start * 48; i < (start + 50) * 48; i++) {
        const base = swing[peak * 48 + i] ?? 0;
        hit += (base + contact[i]! + (burst?.[i] ?? 0)) ** 2;
        miss += (base + (cool?.[i - 100 * 48] ?? 0)) ** 2;
      }
      expect(10 * Math.log10(hit / (50 * 48)), name).toBeGreaterThan(-30);
      expect(10 * Math.log10(hit / Math.max(miss, 1e-9)), name).toBeGreaterThan(4);
    }
  },
);
