import { writeFile } from 'node:fs/promises';
import { mulberry32 } from '../src/domain/shared/prng';
import { spriteMap, type cues } from '../src/shell/audio/cues';

type Cue = keyof typeof cues;

// 시작 주파수, 크기, 잔향 시간, 끝 주파수, 시작 지연. 주파수가 0인 층은 대역 제한 잡음이다.
type Voice = readonly [hz: number, amplitude: number, tail: number, endHz?: number, delay?: number];
function cut(white: boolean, weak = false, heavy = false): Voice[] {
  const layers: Voice[] = [
    [0, 0.24, 0.07],
    [1691, 0.16, 0.11, 1180],
    [2753, 0.083, 0.134],
    [heavy ? 122 : 187, heavy ? 0.48 : 0.29, heavy ? 0.32 : 0.168, 48],
    white ? [1278, 0.18, 0.21, 1800] : [229, 0.26, 0.22, 91],
  ];
  if (weak)
    layers.push(
      [0, 0.36, 0.142, 0, 0.013],
      [white ? 3126 : 429, 0.17, 0.15, white ? 2412 : 113, 0.021],
    );
  if (heavy) layers.push([0, 0.27, 0.17, 0, 0.04], [64, 0.29, 0.27, 37, 0.051]);
  return layers;
}
const grunt: Voice[] = [
  [166, 0.151, 0.228, 85, 0.044],
  [332, 0.09, 0.221, 170, 0.044],
  [498, 0.069, 0.186, 255, 0.044],
  [0, 0.076, 0.17, 0, 0.048],
];
const clang: Voice[] = [
  [0, 0.18, 0.089],
  [694, 0.16, 0.193],
  [1431, 0.16, 0.223],
  [3190, 0.06, 0.157],
];
const score: Record<Cue, readonly Voice[]> = {
  white: [
    [1174.66, 0.22, 0.27],
    [1760, 0.1, 0.21],
    [2351, 0.066, 0.14],
    [3521, 0.031, 0.13],
  ],
  black: [
    [120, 0.32, 0.29, 64],
    [220, 0.14, 0.28, 145],
    [320, 0.08, 0.16, 115],
    [0, 0.074, 0.09],
  ],
  whiteAim: [
    [587, 0.129, 0.566, 618],
    [1175, 0.1, 0.52, 1203],
    [1760, 0.065, 0.34, 1810, 0.094],
    [2349, 0.043, 0.39, 2359, 0.148],
    [0, 0.069, 0.46],
  ],
  blackAim: [
    [98, 0.26, 0.56, 74],
    [147, 0.157, 0.46, 190],
    [294, 0.073, 0.44, 194, 0.14],
    [0, 0.135, 0.54],
  ],
  beam: [
    [130, 0.19, 0.46, 76],
    [333, 0.066, 0.36, 1000],
    [0, 0.28, 0.41],
    [55, 0.18, 0.29, 46],
  ],
  charge: [
    [0, 0.19, 0.125],
    [779, 0.15, 0.18],
    [2186, 0.14, 0.18],
    [2873, 0.091, 0.174],
    [4014, 0.065, 0.136],
    [0, 0.21, 0.134, 0, 0.145],
    [913, 0.165, 0.207, 913, 0.145],
    [2451, 0.154, 0.18, 2451, 0.145],
    [3675, 0.088, 0.16, 3675, 0.145],
    [4612, 0.08, 0.112, 4612, 0.145],
  ],
  rush: [
    [0, 0.24, 0.2],
    [275, 0.17, 0.19, 53],
    [110, 0.13, 0.21, 36],
  ],
  fall: [
    [475, 0.17, 0.61, 48],
    [226, 0.21, 0.57, 75],
    [0, 0.2, 0.6],
    [955, 0.048, 0.29, 78, 0.25],
  ],
  crash: [
    [135, 0.33, 0.48, 29],
    [0, 0.32, 0.31],
    [232, 0.15, 0.31, 46],
    [51, 0.25, 0.46],
  ],
  absorb: [
    [394, 0.16, 0.15, 850],
    [982, 0.07, 0.155, 1321],
    [0, 0.06, 0.065],
  ],
  perfect: [
    [1175, 0.21, 0.3],
    [2350, 0.082, 0.17],
    [1760, 0.16, 0.29, 1760, 0.042],
    [3520, 0.038, 0.2, 3520, 0.052],
    [394, 0.1, 0.31, 880],
  ],
  parry: [
    [0, 0.49, 0.234],
    [338, 0.19, 0.49],
    [723, 0.187, 0.509],
    [1266, 0.14, 0.416],
    [1697, 0.104, 0.43],
    [3106, 0.085, 0.32],
    [4775, 0.061, 0.255],
    [117, 0.35, 0.34, 44],
    [62, 0.176, 0.412],
    [2349, 0.06, 0.45, 2349, 0.032],
  ],
  switch: [
    [142, 0.145, 0.18, 449],
    [0, 0.08, 0.18],
    [440, 0.052, 0.173, 732],
  ],
  rhythm: [
    [588, 0.13, 0.31],
    [880, 0.13, 0.25, 880, 0.037],
    [1760, 0.112, 0.243, 1760, 0.073],
    [0, 0.04, 0.26],
  ],
  slash: [
    [186, 0.27, 0.31, 47],
    [0, 0.24, 0.23],
    [417, 0.087, 0.18, 126],
    [76, 0.2, 0.29, 44, 0.034],
  ],
  barrage: [
    [1175, 0.12, 0.22, 455],
    [0, 0.19, 0.23],
    [228, 0.22, 0.3, 96],
    [1644, 0.084, 0.21, 550, 0.081],
  ],
  swing: [
    [0, 0.21, 0.155],
    [165, 0.145, 0.15, 69],
    [334, 0.07, 0.11, 154],
  ],
  foot: [
    [0, 0.092, 0.09],
    [128, 0.11, 0.08, 57],
    [762, 0.023, 0.046, 450, 0.022],
  ],
  step: [
    [0, 0.34, 0.181],
    [176, 0.19, 0.131, 48],
    [875, 0.08, 0.121, 134, 0.014],
    [0, 0.11, 0.102, 0, 0.049],
  ],
  stone: [
    [0, 0.24, 0.196],
    [185, 0.18, 0.14, 75],
    [0, 0.2, 0.076, 0, 0.038],
    [686, 0.087, 0.11, 250, 0.063],
    [0, 0.135, 0.149, 0, 0.092],
  ],
  whiteCut: cut(true),
  blackCut: cut(false),
  whiteCrack: cut(true, true),
  blackCrack: cut(false, true),
  whiteFinish: cut(true, false, true),
  blackFinish: cut(false, false, true),
  whiteShatter: cut(true, true, true),
  blackShatter: cut(false, true, true),
  block: clang,
  pierce: [...clang, ...grunt, [0, 0.25, 0.22], [82, 0.16, 0.23, 39]],
  clatter: [
    ...clang,
    [0, 0.26, 0.21],
    [422, 0.13, 0.27, 385, 0.094],
    [1221, 0.071, 0.31, 1103, 0.094],
    [0, 0.12, 0.08, 0, 0.172],
  ],
  spark: [
    [0, 0.21, 0.087],
    [619, 0.17, 0.123, 289],
    [1432, 0.053, 0.13],
    [2339, 0.057, 0.09],
  ],
  hurt: [
    ...grunt,
    [391, 0.13, 0.139, 258],
    [937, 0.09, 0.081],
    [0, 0.24, 0.17],
    [122, 0.24, 0.21, 59],
    [226, 0.12, 0.17, 79],
  ],
  broken: [
    [0, 0.25, 0.18],
    [337, 0.22, 0.29, 57],
    [561, 0.18, 0.32, 83],
    [106, 0.25, 0.28, 57],
  ],
  triple: [
    [587, 0.175, 0.52],
    [880, 0.14, 0.5, 880, 0.077],
    [1175, 0.127, 0.49, 1175, 0.148],
    [2350, 0.042, 0.32, 2350, 0.189],
  ],
  shrine: [
    [294, 0.15, 0.61],
    [440, 0.1, 0.62],
    [1175, 0.065, 0.4, 1175, 0.1],
    [880, 0.07, 0.53, 880, 0.076],
  ],
  victory: [
    [147, 0.17, 1.76],
    [220, 0.13, 1.76],
    [294, 0.12, 1.51],
    [440, 0.11, 1.42, 440, 0.19],
    [660, 0.09, 1.33, 660, 0.31],
    [880, 0.085, 1.18, 880, 0.44],
    [1175, 0.07, 1.1, 1175, 0.57],
    [1760, 0.043, 0.86, 1760, 0.72],
  ],
  defeat: [
    [147, 0.22, 0.8, 58],
    [220, 0.12, 0.77, 77],
    [0, 0.17, 0.52],
    [73, 0.19, 0.75, 36],
  ],
  // 타격음이 걷힐 때 완성음의 가운데 음 하나가 남는다. 배음은 먼저 걷는다.
  pair: [
    [880, 0.23, 0.29, 880, 0.029],
    [1760, 0.081, 0.17, 1760, 0.029],
    [2644, 0.03, 0.086, 2644, 0.029],
  ],
  plungeDraw: [],
  plungeFold: [],
};

const rate = 24000;
// 칼을 들 때 넓어지는 바람 대역을 발이 닿으면 좁힌다. 금속성 배음과 충격의 첫머리는 뺀다.
function plungeWind(samples: Float32Array, closing: boolean) {
  const random = mulberry32(closing ? 281 : 280);
  let air = 0,
    low = 0;
  for (let i = 0; i < samples.length; i++) {
    const u = i / samples.length;
    const width = closing ? (1 - u) ** 2 : u;
    const cutoff = 420 + 1540 * width;
    air += (random() * 2 - 1 - air) * (1 - Math.exp((-2 * Math.PI * cutoff) / rate));
    low += (air - low) * 0.07;
    const envelope = closing
      ? Math.sin(Math.PI * Math.min(0.5, 2.6 * u)) * (1 - u) ** 1.6
      : Math.sin(Math.PI * Math.min(0.5, 0.7 * u)) ** 2 * Math.min(1, 4 * (1 - u));
    samples[i] = (air - low) * envelope * (closing ? 0.32 : 0.19);
  }
}
const map = spriteMap();
const length = Object.values(map).reduce((n, [, ms]) => n + (ms + 24) * (rate / 1000), 0);
const wav = Buffer.alloc(length * 2 + 44);
wav.write('RIFF', 0);
wav.writeUInt32LE(wav.length - 8, 4);
wav.write('WAVEfmt ', 8);
wav.writeUInt32LE(16, 16);
wav.writeUInt16LE(1, 20);
wav.writeUInt16LE(1, 22);
wav.writeUInt32LE(rate, 24);
wav.writeUInt32LE(rate * 2, 28);
wav.writeUInt16LE(2, 32);
wav.writeUInt16LE(16, 34);
wav.write('data', 36);
wav.writeUInt32LE(length * 2, 40);
const noise = mulberry32(2026);
for (const name of Object.keys(score) as Cue[]) {
  const [offset, ms] = map[name]!;
  const samples = new Float32Array(ms * (rate / 1000));
  for (const [hz, vol, tail, end = hz, delay = 0] of score[name]) {
    let phase = 0,
      filtered = 0;
    for (let i = Math.floor(rate * delay); i < samples.length; i++) {
      const t = Math.max(0, i / rate - delay);
      if (t >= tail) break;
      const u = t / tail;
      phase += (Math.PI * 2 * (hz + (end - hz) * u)) / rate;
      if (!hz) filtered = filtered * 0.56 + (noise() * 2 - 1) * 0.44;
      const carrier = hz ? Math.sin(phase) : filtered;
      const env = Math.min(t / 0.003, 1) * Math.exp(-4.7 * u) * Math.min(1, (tail - t) * 130);
      samples[i] = samples[i]! + carrier * env * vol;
    }
  }

  if (name === 'charge') {
    // 두 번 긁히는 금속의 짧은 마찰과 공명 주파수를 겹친다.
    for (let i = 0; i < samples.length; i++) {
      const t = i / rate;
      const u = t < 0.145 ? t : t - 0.145;
      const envelope = Math.min(1, u / 0.018) * Math.max(0, 1 - u / 0.117);
      const scrape = Math.sin(
        2 * Math.PI * (1460 + 1700 * u) * u + 0.8 * Math.sin(2 * Math.PI * 190 * u),
      );
      samples[i] = samples[i]! + (0.13 * scrape + 0.195 * (noise() - 0.5)) * envelope;
    }
  }
  // 고원 석벽에서 돌아오는 반사음은 다음 신호를 덮지 않도록 짧게 줄인다.
  const dry = samples.slice();
  for (const delay of [0.013, 0.021, 0.031, 0.048, 0.072, 0.099, 0.127]) {
    const lag = Math.floor(delay * rate);
    for (let i = lag; i < samples.length; i++)
      samples[i] = samples[i]! + dry[i - lag]! * 0.139 * Math.exp(-delay * 13);
  }
  // 착지 뒤 울림이 남지 않도록 반사음을 넣지 않은 바람만 쓴다.
  if (name === 'plungeDraw' || name === 'plungeFold') plungeWind(samples, name === 'plungeFold');
  for (let i = 0; i < samples.length; i++) {
    const fade = Math.min(1, (samples.length - 1 - i) / 72);
    const value = Math.tanh(samples[i]! * 1.55) * 0.66 * fade;
    wav.writeInt16LE(Math.round(value * 32767), 44 + 2 * (offset * (rate / 1000) + i));
  }
}
await writeFile('public/highland/resonance.wav', wav);
