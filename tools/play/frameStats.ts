export function frameStats(values: readonly number[]) {
  const n = values.length;
  if (!n || values.some((x) => !Number.isFinite(x) || x <= 0))
    throw RangeError('양수 프레임 간격이 필요합니다.');
  const sorted = [...values].sort((a, b) => a - b);
  const p95 = sorted[Math.ceil(0.95 * n) - 1]!;
  const p99 = sorted[Math.ceil(0.99 * n) - 1]!;
  return {
    n,
    p95,
    p5fps: 1000 / p95,
    p99,
    p1fps: 1000 / p99,
    ge50: values.filter((ms) => ms >= 50).length,
    ge100: values.filter((ms) => ms >= 100).length,
  };
}
