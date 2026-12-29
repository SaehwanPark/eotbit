import { frameStats } from './frameStats';
// P0 관측기의 시계는 모두 문서 시작 기준 ms. 렌더 반환과 화면 표시는 별개다.
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { z } from 'zod';

const time = z.number().nonnegative();
const capture = z.object({
  env: z.object({
    w: z.literal(1920),
    h: z.literal(1080),
    dpr: z.literal(1),
    q: z.literal('high'),
    hidden: z.literal(false),
    focus: z.literal(true),
    gpu: z.string().includes('M3 Max'),
  }),
  errors: z.array(z.string()).length(0),
  rows: z.array(z.tuple([z.int().nonnegative(), time, time, time, time]).rest(z.number())).min(2),
});
const { rows } = capture.parse(JSON.parse(await readFile(process.argv[2]!, 'utf8')));
for (let i = 1; i < rows.length; i++) {
  const prev = rows[i - 1]!,
    row = rows[i]!;
  assert(row[0] >= prev[0] && row[0] - prev[0] <= 3);
  assert(row[1] > prev[1] && row[2] >= prev[4] && row[3] >= row[2] && row[4] >= row[3]);
}
for (const [from, to] of [
  [450, 750],
  [1620, 2220],
  [11400, 12000],
] as const) {
  const first = rows.findIndex((r) => r[0] >= from);
  const last = rows.findIndex((r) => r[0] >= to);
  assert(first > 0 && last > first, '구간 전후의 연속 기록이 필요합니다.');
  const start = rows[first]!,
    end = rows[last]!;
  const wall = end[4] - start[4];
  const intervals = (k: 1 | 2 | 4) =>
    rows.slice(first + 1, last + 1).map((r, i) => r[k] - rows[first + i]![k]);
  console.log({
    from,
    to,
    actual: [start[0], end[0]],
    wall,
    meanFps: (1000 * (last - first)) / wall,
    ticksPerSecond: (1000 * (end[0] - start[0])) / wall,
    renderReturn: frameStats(intervals(4)),
    callback: frameStats(intervals(2)),
    raf: frameStats(intervals(1)),
  });
}
