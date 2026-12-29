import { summarize } from './profileStats';
// P0 관측기의 시계는 모두 문서 시작 기준 ms. 렌더 반환과 화면 표시는 별개다.
import { readFile } from 'node:fs/promises';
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
for (const section of summarize(rows)) console.log(section);
