import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readScenario } from './scenario';
import { PlaySession } from './session';
import { sunsetSilence, sunsetTicks } from '../../src/domain/progression/story';

const game = new PlaySession();
const cloud = process.argv.includes('--dark') ? 900 : 0;
const chapter = 'chapter-7-2026';
const cuts = [15329, 15719, 16665, 16829];
const photo = (tick: number) =>
  cuts.some((t) => Math.abs(tick - t) <= 4) ||
  (tick > 15329 && tick < 15719 && (tick - 15329) % 10 === 0) ||
  (tick > 16665 && tick < 16829 && (tick - 16665) % 10 === 0);

// 720p에서 자원·자막을 피해 화면 양옆과 가운데의 밝기를 구분한다. SDR 화면 표본이며 물리적 조도는 아니다.
async function exposure() {
  const src = 'data:image/png;base64,' + (await game.page.screenshot()).toString('base64');
  return game.page.evaluate(async (src) => {
    const image = new Image();
    image.src = src;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(image, 0, 0);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const totals = [0, 0],
      counts = [0, 0];
    for (let y = 136; y < 504; y += 4)
      for (let x = 112; x < 1168; x += 4) {
        const side = x < 424 || x >= 856 ? 0 : 1;
        const i = (y * canvas.width + x) * 4;
        totals[side] =
          totals[side]! + 0.2126 * pixels[i]! + 0.7152 * pixels[i + 1]! + 0.0722 * pixels[i + 2]!;
        counts[side] = counts[side]! + 1;
      }
    return totals.map((v, i) => Math.round((v / counts[i]!) * 100) / 100);
  }, src);
}
const check = process.argv.includes('--limits');
const sources = process.argv.includes('--chapter')
  ? [chapter]
  : [chapter, 'duel-13-story', 'sigils-easy', 'sigils-normal', 'sigils-hard', 'duel-15-white'];
try {
  for (const source of sources) {
    const { mode, seed, scene, initialSave, steps } = await readScenario(source);
    await game.start(seed, mode, scene, JSON.stringify(initialSave));
    const hash = createHash('sha256');
    let tick = 0,
      frames = 0,
      together = 0,
      attack = 0,
      warnings = 0,
      parried = 0,
      sunset = 0,
      both = 0,
      one = 0,
      none = 0,
      split = 0;
    let previousHorizon: number | undefined;
    let jump = 0,
      steepest = 0;
    let prior = '',
      emitted = '',
      previousZone = '';
    const transitions = [],
      measurements = [],
      zones = [];
    const main = source === chapter;
    const twins = source === 'duel-13-story';
    for (const step of steps) {
      assert(!step.reload);
      if (step.input) await game.input(step.input);
      const end = tick + step.ticks;
      while (tick < end) {
        const sample = main
          ? (tick >= 4695 && tick < 5795) ||
            (tick >= 15319 && tick < 15730) ||
            (tick >= 16660 && tick < 16836) ||
            (tick >= 17245 && tick < 17490)
          : twins
            ? tick >= 5000
            : source === 'sigils-easy'
              ? tick >= 4515 && tick < 4602
              : tick >= 1360 && tick < 2240;
        const n = Math.min(end - tick, sample ? 1 : 8);
        const s = await game.observe(n, false, cloud);
        tick += n;
        assert('events' in s && s.tick === tick && s.field?.rift);
        if (step.expect && tick === end) assert.partialDeepStrictEqual(s, step.expect);
        const {
          player,
          boss,
          field: { rift },
          events,
          journey,
          camera,
        } = s;
        hash.update(JSON.stringify([tick, player, boss, rift, events, journey, camera]));
        if (main && rift.zone && previousZone !== rift.zone) {
          previousZone = rift.zone;
          zones.push([tick, previousZone]);
        }
        if (!sample && !boss && !step.capture && s.sunset === null) continue;
        const frame = await game.page.evaluate(() => {
          const { rift, keeper, horizon, beams, signals, rays } = window.__EOTBIT_PLAY__!.inspect();
          return { rift, keeper, horizon, beams, signals: signals.map((s) => s.name), rays };
        });
        frames++;
        const parts = frame.rift.map((p) => p.name);
        assert.equal(parts.includes('Link'), rift.linked, '쌍성 연결 ' + tick);
        const partner = frame.rift.find((p) => p.name === 'Partner');
        if (partner && frame.keeper && boss?.kind === 'monolith') {
          const other = s.enemies.find((e) => e.id === 1001);
          assert(other && other.polarity !== boss.polarity);
          assert(Math.hypot(other.x - partner.center.x, other.z - partner.center.z) < 1e-4);
          const points = [frame.keeper.center, partner.center.center];
          if (
            points.every(
              (p) => p.depth > 0 && p.depth < 1 && p.x > 12 && p.x < 1268 && p.y > 12 && p.y < 708,
            )
          )
            together++;
          if (!rift.linked) parried++;
          if (frame.signals.includes('ChargeSignal')) warnings++;
          if (frame.beams.length) {
            const beam = frame.beams[0]!;
            assert.equal(beam.color, other.polarity);
            assert(
              Math.hypot(beam.x - frame.rays[0]!.start.x, beam.z - frame.rays[0]!.start.z) < 1e-4,
            );
          }
          attack++;
        }
        if (s.sunset !== null) {
          assert(parts.includes('Sun'));
          assert.equal(parts.includes('Hand'), s.sunset >= sunsetSilence);
          if (main) {
            assert.equal(s.sunset, tick - cuts[0]!);
            sunset++;
          }
        }
        const glyphs = parts.filter((p) => p.startsWith('Glyph')).sort();
        if (boss?.shielding) {
          assert(parts.includes('Shield'));
          const remaining = boss.interlude
            ? []
            : ['black', 'white'].filter((c) => !boss.extinguished?.some((used) => used === c));
          assert.deepEqual(
            glyphs,
            remaining.map((c) => 'Glyph' + c),
          );
          if (glyphs.length === 2) both++;
          else if (glyphs.length === 1) one++;
          else none++;
        } else assert.equal(glyphs.length, 0);
        if (boss?.extinguished?.length === 2) split++;
        const key = parts.slice().sort().join(',');
        const phase = (boss?.extinguished ?? []).join(',');
        if (prior !== key || phase !== emitted) {
          transitions.push([tick, key, phase]);
          prior = key;
          emitted = phase;
        }
        // 실전 시점과 연결하는 첫 틱과 마지막 틱도 포함한다.
        if (main && tick >= 15328 && tick <= 15719) {
          assert(frame.horizon && Number.isFinite(frame.horizon.y));
          const y = frame.horizon.y;
          if (previousHorizon !== undefined && Math.abs(y - previousHorizon) > jump) {
            jump = Math.abs(y - previousHorizon);
            steepest = tick;
          }
          previousHorizon = y;
        }
        if (main && photo(tick)) {
          assert(frame.horizon);
          measurements.push([tick, Math.round(frame.horizon.y * 100) / 100, ...(await exposure())]);
        }
      }
    }
    if (main) {
      assert.equal(sunset, sunsetTicks);
      if (check) {
        assert(jump > 0 && jump <= 18, '일몰 중 한 틱의 지평선 이동 ' + jump + 'px @' + steepest);
        for (const t of cuts) {
          const a = measurements.find((s) => s[0] === t - 1);
          const b = measurements.find((s) => s[0] === t);
          assert(a && b, '전환 표본 누락 ' + t);
          for (const i of [2, 3])
            assert(Math.abs(a[i]! - b[i]!) <= 15, '전환 밝기 ' + t + ' ' + a[i] + ' → ' + b[i]);
        }
      }
      assert.deepEqual(
        zones.map((z) => z[1]),
        ['shadow', 'slope', 'ruins', 'plain'],
      );
    }
    if (main || twins) assert(together > 0 && warnings > 0 && parried > 0);
    if (!twins) assert(both > 0 && one > 0 && split > 0);
    console.log(
      JSON.stringify({
        source,
        cloud,
        tick,
        frames,
        attack,
        together,
        warnings,
        parried,
        sunset,
        both,
        one,
        none,
        split,
        zones,
        transitions,
        digest: hash.digest('hex'),
        jump,
        steepest,
        measurements,
      }),
    );
  }
} finally {
  await game.stop();
}
