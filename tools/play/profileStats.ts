import assert from 'node:assert/strict';
import { frameStats } from './frameStats';

// Node and Chrome can round the last decimal of trig results differently.
export function validateEvents(expected: unknown, actual: unknown, key = '') {
  if (expected === actual) return;
  if (expected && actual && typeof expected === 'object' && typeof actual === 'object') {
    assert.equal(Array.isArray(actual), Array.isArray(expected));
    assert.deepEqual(Object.keys(expected).sort(), Object.keys(actual).sort());
    for (const [k, v] of Object.entries(expected)) validateEvents(v, Reflect.get(actual, k), k);
    return;
  }
  assert(
    ['x', 'y', 'z', 'vx', 'vz', 'incomingAngle'].includes(key) &&
      typeof actual === 'number' &&
      typeof expected === 'number' &&
      Math.abs(actual - expected) < 1e-10,
    '재생 사건 불일치 ' + key + ' ' + String(expected) + ' / ' + String(actual),
  );
}

type Row = [number, number, number, number, number, ...number[]];
export function summarize(rows: Row[]) {
  for (let i = 1; i < rows.length; i++) {
    const prev = rows[i - 1]!,
      row = rows[i]!;
    assert(row[0] >= prev[0] && row[0] - prev[0] <= 3);
    assert(row[1] > prev[1] && row[2] >= prev[4] && row[3] >= row[2] && row[4] >= row[3]);
  }
  return (
    [
      [450, 750],
      [1620, 2220],
      [11400, 12000],
    ] as const
  ).map(([from, to]) => {
    const first = rows.findIndex((r) => r[0] >= from);
    const last = rows.findIndex((r) => r[0] >= to);
    assert(first > 0 && last > first, '구간 전후의 연속 기록이 필요합니다.');
    const start = rows[first]!,
      end = rows[last]!;
    const wall = end[4] - start[4];
    const intervals = (k: 1 | 2 | 4) =>
      rows.slice(first + 1, last + 1).map((r, i) => r[k] - rows[first + i]![k]);
    const returned = intervals(4);
    return {
      from,
      to,
      actual: [start[0], end[0]],
      wall,
      meanFps: (1000 * (last - first)) / wall,
      ticksPerSecond: (1000 * (end[0] - start[0])) / wall,
      renderReturn: frameStats(returned),
      max: Math.max(...returned),
      callback: frameStats(intervals(2)),
      raf: frameStats(intervals(1)),
    };
  });
}
