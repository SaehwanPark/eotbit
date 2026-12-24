import { execFileSync } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { saberCues } from '../src/shell/audio/cues';

// 준비된 스테레오 원음을 모노로 묶는다. 루프 경계와 첫 판정이 밀리지 않게 앞뒤 표본을 보존한다.
await mkdir('public/saber', { recursive: true });
for (const name of ['white-hum', 'black-hum', ...Object.keys(saberCues)]) {
  execFileSync('ffmpeg', [
    '-loglevel',
    'error',
    '-y',
    '-i',
    `docs/saber-sfx/${name}.wav`,
    // 반발음의 저역은 남기고 작은 스피커에서 묻히던 첫 마찰음만 돋운다.
    ...(name === 'rebound' ? ['-af', 'aformat=channel_layouts=mono,highshelf=f=600:g=10'] : []),
    '-map_metadata',
    '-1',
    '-bitexact',
    '-ar',
    '48000',
    '-ac',
    '1',
    '-c:a',
    'pcm_s16le',
    `public/saber/${name}.wav`,
  ]);
}
