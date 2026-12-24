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
