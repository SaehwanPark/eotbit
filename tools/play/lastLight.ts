import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readScenario } from './scenario';
import { exposure, jewelPixels, sunPixels } from './exposure';
import { PlaySession } from './session';
import { sunsetSilence, sunsetTicks } from '../../src/domain/progression/story';

const game = new PlaySession();
const cloud = process.argv.includes('--dark') ? 900 : 0;
const chapter = 'chapter-7-2026';
const cores = [4697, 4727, 4793, 4851, 5106, 5136, 5260, 5651];
const cuts = [15329, 15719, 16665, 16829];
const photo = (tick: number) =>
  cuts.some((t) => Math.abs(tick - t) <= 4) ||
  (tick > 15329 && tick < 15719 && (tick - 15329) % 10 === 0) ||
  (tick > 16665 && tick < 16829 && (tick - 16665) % 10 === 0);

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
    let remainingSun: number | undefined;
    let jump = 0,
      steepest = 0;
    let prior = '',
      emitted = '',
      previousZone = '';
    const transitions = [],
      jewels = [],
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
          if (main && cores.includes(tick)) {
            const black = other.polarity === 'black';
            const count = await jewelPixels(game, partner.center.center, black);
            jewels.push([tick, other.polarity, count]);
            if (check) assert(count >= 275, '쌍성 보석 중심 17×17 ' + count + '칸 @' + tick);
          }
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
        if (main && tick === cuts[1]! - 1) remainingSun = await sunPixels(game);
        if (main && photo(tick)) {
          assert(frame.horizon);
          measurements.push([
            tick,
            Math.round(frame.horizon.y * 100) / 100,
            ...(await exposure(game)),
          ]);
        }
      }
    }
    if (main) {
      assert.equal(sunset, sunsetTicks);
      assert.equal(jewels.length, cores.length);
      if (check) {
        assert.equal(remainingSun, 0, '복귀 직전 지평선 위에 남은 해');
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
        jewels,
        warnings,
        parried,
        sunset,
        remainingSun,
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
