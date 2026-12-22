import type { CDPSession } from 'playwright-core';
import { z } from 'zod';

const collection = z.object({
  name: z.string(),
  ph: z.literal('X'),
  dur: z.number(),
  tid: z.number(),
  ts: z.number(),
});

export async function traceMemory(cdp: CDPSession) {
  const gc: z.infer<typeof collection>[] = [];
  const heap: { seconds: number; used: number; committed: number; backing: number }[] = [];
  const start = performance.now();
  async function sample() {
    const point = await cdp.send('Runtime.getHeapUsage');
    heap.push({
      seconds: (performance.now() - start) / 1000,
      used: point.usedSize,
      committed: point.totalSize,
      backing: point.backingStorageSize,
    });
  }
  cdp.on('Tracing.dataCollected', ({ value }) => {
    for (const raw of value) {
      if (raw['name'] !== 'MajorGC' && raw['name'] !== 'MinorGC') continue;
      const e = collection.safeParse(raw);
      if (e.success) gc.push(e.data);
    }
  });
  await cdp.send('Tracing.start', {
    traceConfig: {
      includedCategories: ['devtools.timeline'],
      excludedCategories: ['*'],
      traceBufferSizeInKb: 512 * 1024,
    },
    transferMode: 'ReportEvents',
  });
  await sample();
  // GC를 강제로 호출하지 않는다. V8 힙과 배열 버퍼는 별도로 기록한다.
  const timer = setInterval(() => {
    void sample().catch(() => clearInterval(timer));
  }, 5000);
  timer.unref();
  return async () => {
    clearInterval(timer);
    await sample();
    const finished = new Promise<boolean>((resolve) =>
      cdp.once('Tracing.tracingComplete', (e) => resolve(e.dataLossOccurred)),
    );
    await cdp.send('Tracing.end');
    if (await finished) throw new Error('Chrome 트레이스 버퍼가 부족해 GC 기록이 유실됐습니다.');
    return { gc, heap };
  };
}
