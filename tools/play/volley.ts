import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { readScenario } from './scenario';
import { PlaySession } from './session';
import { projectedShots, measureVolley } from './shotContrast';
import { quality } from './display';

// 겹쳐 쏘는 네 줄의 탄막에서 같은 탄의 24방향 중심과 외곽이 연속해서 읽히는지 비교한다.
const game = new PlaySession();
const dark = process.argv.includes('--dark') ? 900 : 0;
// 0은 한쪽 이상이 가려짐, 1은 두 중심, 2는 그 사이의 경계까지 구별됨을 뜻한다.
const baseline = z.object({
  cloud: z.number(),
  shots: z.string().regex(/^[01]+$/),
  gaps: z.string().regex(/^[012]+$/),
});
const controls = process.argv.includes('--limits')
  ? z
      .record(z.string(), z.object({ digest: z.string(), high: baseline, low: baseline }))
      .parse(JSON.parse(await readFile('docs/graphics/launch-shots.json', 'utf8')))
  : undefined;

function preserve(label: string, before: string, after: string) {
  assert.equal(after.length, before.length, label + ' 표본 수');
  const lost = [...before].flatMap((v, i) => (after[i]! < v ? [i] : []));
  assert.deepEqual(lost, [], label + ' 이전에 구별되던 표본');
}

const series = [
  10094, 10106, 10118, 10130, 10142, 10154, 10166, 10167, 10171, 10178, 10190, 10202, 10214, 10221,
  10226, 10238, 10250, 10262, 10274, 10286, 10298, 10310, 10322, 10334, 10346, 10358, 10370, 10382,
];
async function session(side: boolean) {
  const cross = process.argv.includes('--cross');
  const source = (cross ? 'episode-1-4' : 'episode-1-2026') + (side ? '-side' : '');
  const { seed, mode, scene, initialSave, steps } = await readScenario(source);
  // 두 시드의 기사전 시작 시각 차이를 보정해 같은 공격을 비교한다.
  const offset = cross ? (side ? 313 : 135) : side ? 475 : 0;
  const times = series.map((t) => t + offset);
  await game.start(seed, mode, scene, JSON.stringify(initialSave));
  const digest = createHash('sha256');
  let tick = 0;
  const frames = [];
  const boundaries: string[] = [];
  for (const step of steps) {
    if (tick >= times.at(-1)!) break;
    assert(!step.reload);
    if (step.input) await game.input(step.input);
    const end = tick + step.ticks;
    for (const next of [...times.filter((t) => t > tick && t < end), end]) {
      const state = await game.observe(next - tick, false, dark);
      tick = next;
      if (!times.includes(tick)) continue;
      assert('hazards' in state && state.tick === tick);
      const points = await projectedShots(game.page);
      const { samples, gaps } = await measureVolley(game.page, points);
      digest.update(JSON.stringify([state, points]));
      // 실제 픽셀 기준은 nextShot.ts와 같다. 탄 인덱스와 위치는 digest에 포함한다.
      const scores = samples.map((s) => (s.core >= 16 && s.outline >= 12 ? '1' : '0')).join('');
      for (const p of gaps) boundaries.push(!p.centers ? '0' : p.gap >= 44 ? '2' : '1');
      frames.push({
        tick,
        scores,
        pairs: gaps.length,
        centers: gaps.filter((p) => p.centers).length,
        separated: gaps.filter((p) => p.centers && p.gap >= 44).length,
        ...(process.argv.includes('--pairs') ? { gaps } : {}),
        total: state.hazards.shots,
        readable: scores.replaceAll('0', '').length,
        visible: scores.length,
        white: samples.filter((p) => !p.black).length,
        whiteOutline: samples.filter((p) => !p.black).reduce((n, p) => n + p.outline, 0),
        blackOutline: samples.filter((p) => p.black).reduce((n, p) => n + p.outline, 0),
      });
    }
  }
  assert.deepEqual(
    frames.map((f) => f.tick),
    times,
  );
  const samples = frames.map((f) => f.scores).join('');
  const hash = digest.digest('hex');
  const neighbors = boundaries.join('');
  if (controls) {
    const control = controls[source];
    assert(control);
    const reference = control[quality];
    assert.equal(dark, reference.cloud, '일반은 기본 구름, 저사양은 --dark');
    assert.equal(hash, control.digest, source + ' 입력·시점·탄 위치');
    preserve(source + ' 탄', reference.shots, samples);
    preserve(source + ' 백탄 사이', reference.gaps, neighbors);
  }
  console.log(
    JSON.stringify({
      source,
      quality,
      cloud: dark,
      digest: hash,
      pairs: neighbors.length,
      centers: neighbors.replaceAll('0', '').length,
      separated: neighbors.split('2').length - 1,
      total: samples.length,
      readable: samples.replaceAll('0', '').length,
      frames,
    }),
  );
}
try {
  await session(false);
  await session(true);
} finally {
  await game.stop();
}
