import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Line3, Vector3 } from 'three';
import { readScenario } from './scenario';
import { PlaySession } from './session';
import { beamRadiusAt } from '../../src/shell/visuals/beam';

type Point = { x: number; y: number; z: number };
type Screen = { x: number; y: number; depth: number };
const vector = ({ x, y, z }: Point) => new Vector3(x, y, z);
function toLine(p: Point, a: Point, b: Point) {
  const axis = new Line3(vector(a), vector(b));
  return axis.closestPointToPoint(vector(p), true, new Vector3()).distanceTo(vector(p));
}
const game = new PlaySession({ width: 1280, height: 720 });

// 56개 고리 정점 각각의 ±3px에서 실제 금색과 쳐내기 직전의 밝은 노랑을 구분한다. 화면 밖의 호는 따로 남긴다.
async function coverage(rim: Screen[]) {
  const png = await game.page.screenshot();
  return game.page.evaluate(
    async ({ src, rim }) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext('2d', { willReadFrequently: true })!;
      context.drawImage(image, 0, 0);
      let visible = 0,
        gold = 0,
        pale = 0;
      for (const p of rim) {
        const x = Math.round(p.x),
          y = Math.round(p.y);
        if (
          x < 3 ||
          x >= image.width - 3 ||
          y < 3 ||
          y >= image.height - 3 ||
          p.depth < 0 ||
          p.depth > 1
        )
          continue;
        visible++;
        const pixels = context.getImageData(x - 3, y - 3, 7, 7).data;
        let warm = false,
          flash = false;
        for (let i = 0; i < pixels.length; i += 4) {
          const r = pixels[i]!,
            g = pixels[i + 1]!,
            b = pixels[i + 2]!;
          if (r > 184 && g > 112 && r - b > 60 && g - b > 32) warm = true;
          if (r > 226 && g > 208 && r >= g - 4 && r - b > 17 && g - b > 14) flash = true;
        }
        if (warm) gold++;
        else if (flash) pale++;
      }
      return { visible, gold, pale };
    },
    { src: 'data:image/png;base64,' + png.toString('base64'), rim },
  );
}

const digest = createHash('sha256');
const cloud = process.argv.includes('--dark') ? 900 : 0;
const ring = [];
let maxOrigin = 0,
  maxOffset = 0,
  maxGuard = 0,
  minLength = Infinity,
  maxLength = 0;
let warnings = 0,
  fired = 0,
  blocked = 0,
  signals = 0;
let tick = 0;
try {
  const { mode, seed, initialSave, steps, scene } = await readScenario('saber-monolith');
  await game.start(seed, mode, scene, JSON.stringify(initialSave));
  const failures: string[] = [];
  game.page.on('pageerror', (err) => failures.push(err.message));
  game.page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.text().startsWith('[model]')) failures.push(msg.text());
  });
  for (const step of steps) {
    assert(!step.reload);
    if (step.input) await game.input(step.input);
    const end = tick + step.ticks;
    const skip = Math.min(end, 3509) - tick;
    if (skip > 0) {
      await game.observe(skip, true, cloud);
      tick += skip;
    }
    while (tick < end) {
      tick++;
      const s = await game.observe(1, false, cloud);
      assert('events' in s && s.tick === tick);
      const frame = await game.page.evaluate(() => window.__EOTBIT_PLAY__!.inspect());
      assert(frame.keeper && frame.tick === tick && s.boss?.kind === 'monolith');
      const { beams, rays, signals: circles, blade, keeper } = frame;
      assert.equal(beams.length, rays.length);
      digest.update(JSON.stringify([tick, s.player, s.boss, s.events, beams, s.camera]));
      if (step.expect && tick === end) assert.partialDeepStrictEqual(s, step.expect);
      if (beams.length) {
        assert.equal(beams.length, 1);
        const ray = rays[0]!,
          beam = beams[0]!;
        assert(Math.abs(ray.radius - beamRadiusAt(tick, beam.firesAt)) < 1e-5, '빔 외경 ' + tick);
        maxOrigin = Math.max(maxOrigin, vector(keeper).distanceTo(vector(ray.start)));
        maxOffset = Math.max(maxOffset, toLine(keeper, ray.start, ray.end));
        if (tick < beam.firesAt) warnings++;
        else fired++;
        if (beam.blocked) {
          blocked++;
          maxGuard = Math.max(maxGuard, toLine(ray.end, blade.base, blade.tip));
          const t =
            vector(ray.end).distanceTo(vector(blade.base)) /
            vector(blade.tip).distanceTo(vector(blade.base));
          minLength = Math.min(minLength, t);
          maxLength = Math.max(maxLength, t);
        }
      }
      const charge = circles.find((l) => l.name === 'ChargeSignal');
      assert.equal(!!charge, tick >= 3679 && tick < 3738, '돌격 고리 ' + tick);
      if (charge) {
        signals++;
        assert(circles.some((l) => l.name === 'ChargeCountdown'));
        ring.push({ tick, ...(await coverage(charge.rim.map((p) => p.center))) });
      }
    }
  }
  assert.deepEqual(failures, []);
  assert.deepEqual(
    { warnings, fired, blocked, signals },
    { warnings: 66, fired: 132, blocked: 132, signals: 59 },
  );
  assert(maxGuard < 1e-4);
  console.log(
    JSON.stringify({
      cloud,
      warnings,
      fired,
      blocked,
      signals,
      maxOrigin,
      maxOffset,
      maxGuard,
      minLength,
      maxLength,
      digest: digest.digest('hex'),
      ring,
    }),
  );
} finally {
  await game.stop();
}
