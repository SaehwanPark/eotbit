import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { quality } from './display';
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
async function coverage(rims: Screen[][]) {
  const png = await game.page.screenshot();
  return game.page.evaluate(
    async ({ src, rims }) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext('2d', { willReadFrequently: true })!;
      context.drawImage(image, 0, 0);
      return rims.map((rim) => {
        const mask: string[] = [];
        let visible = 0,
          gold = 0,
          pale = 0;
        for (const p of rim) {
          mask.push('-');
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
          mask[mask.length - 1] = warm || flash ? '1' : '0';
          if (warm) gold++;
          else if (flash) pale++;
        }
        return { visible, gold, pale, mask: mask.join('') };
      });
    },
    { src: 'data:image/png;base64,' + png.toString('base64'), rims },
  );
}

const projection = createHash('sha256');
const digest = createHash('sha256');
const cloud = process.argv.includes('--dark') ? 900 : 0;
const limits = process.argv.includes('--limits');
const side = process.argv.includes('--left')
  ? 'KeyA'
  : process.argv.includes('--right')
    ? 'KeyD'
    : null;
const ring = [];
let innerSeen = 0,
  innerVisible = 0;
let previous: Vector3 | undefined;
let maxStep = 0;
let entryStep = 0;
// 7ba9876의 외장·파편과 금색 문구를 가린 대조군이다. 안내 글자의 노란색은 고리로 세지 않는다.
const control: { projection: string; high: string[]; low: string[] } = JSON.parse(
  await readFile(new URL('../../docs/graphics/keeper-arc.json', import.meta.url), 'utf8'),
);
const comparable = !side && (quality === 'high' ? cloud === 0 : cloud === 900);
const hidden: number[][] = [];
let underFloor = 0;
let originShift = 0;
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
  // 대조용으로만 사용한다. 실제 통과 판정에는 안내와 자원 표시를 모두 포함한다.
  if (process.argv.includes('--no-labels')) {
    assert(!limits, '안내를 가린 화면으로 통과 판정을 할 수 없습니다.');
    await game.page.addStyleTag({
      content: '#boss-alert, .resources {visibility:hidden!important}',
    });
  }
  const failures: string[] = [];
  game.page.on('pageerror', (err) => failures.push(err.message));
  game.page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.text().startsWith('[model]')) failures.push(msg.text());
  });
  for (const step of steps) {
    assert(!step.reload);
    if (side && tick >= 3708) break;
    // 첫 조준이 끝나기 전부터 좌우로 이동한다. 고정한 발사축이 검사를 따라 돌면 안 된다.
    if (side && tick === 3536) await game.input([{ kind: 'key', code: side, down: true }]);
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
      // 전조를 켤 때 코어가 갑자기 움직이거나 첫 돌진 한 틱에 두 번 전진하는지 살핀다.
      if (previous && tick < 3738) {
        const distance = previous.distanceTo(vector(keeper));
        if (tick === 3511) entryStep = distance;
        maxStep = Math.max(maxStep, distance);
      }
      previous = vector(keeper);
      digest.update(JSON.stringify([tick, s.player, s.boss, s.events, beams, s.camera]));
      if (!side && step.expect && tick === end) assert.partialDeepStrictEqual(s, step.expect);
      if (beams.length) {
        assert.equal(beams.length, 1);
        const ray = rays[0]!,
          beam = beams[0]!;
        assert(Math.abs(ray.radius - beamRadiusAt(tick, beam.firesAt)) < 1e-5, '빔 외경 ' + tick);
        originShift = Math.max(originShift, Math.hypot(ray.start.x - beam.x, ray.start.z - beam.z));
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
      if (side) continue;
      const charge = circles.find((l) => l.name === 'ChargeSignal');
      assert.equal(!!charge, tick >= 3679 && tick < 3738, '돌격 고리 ' + tick);
      if (charge) {
        signals++;
        for (const c of circles) {
          assert.equal(c.rim.length, 56);
          projection.update(
            JSON.stringify([
              tick,
              c.name,
              ...[c.center, ...c.rim].map(({ center: { x, y } }) => [
                Math.round(x * 1000),
                Math.round(y * 1000),
              ]),
            ]),
          );
        }
        const countdown = circles.find((c) => c.name === 'ChargeCountdown');
        assert(countdown);
        const [outer, inner] = await coverage(
          [charge, countdown].map((c) => c.rim.map((p) => p.center)),
        );
        assert(outer && inner);
        const { mask, ...seen } = outer;
        innerSeen += inner.gold + inner.pale;
        innerVisible += inner.visible;
        const reference = control[quality][signals - 1]!;
        if (comparable) assert.equal(mask.length, reference.length);
        for (let i = 0; i < mask.length; i++) {
          const point = charge.rim[i]!;
          if (mask[i] !== '-' && point.floor !== null && point.y < point.floor) underFloor++;
          if (comparable && reference[i] === '1' && mask[i] !== '1') hidden.push([tick, i]);
        }
        ring.push({
          tick,
          ...seen,
          inside: inner.gold + inner.pale,
          ...(process.argv.includes('--masks') ? { mask, insideMask: inner.mask } : {}),
        });
      }
    }
  }
  assert.deepEqual(failures, []);
  assert.deepEqual(
    { warnings, fired, blocked, signals },
    { warnings: 66, fired: 132, blocked: side ? 0 : 132, signals: side ? 0 : 59 },
  );
  assert(maxGuard < 1e-4);
  const rimHash = side ? null : projection.digest('hex');
  if (comparable) assert.equal(rimHash, control.projection, '고리 단면의 화면 위치');
  if (limits) {
    assert(maxOffset <= 0.041, '코어와 빔 중심축 간격 ' + maxOffset);
    assert(originShift < 1e-4, '발사 지점 이동 ' + originShift);
    assert(
      entryStep <= 0.08 && maxStep <= 0.41,
      '조준·돌진 시작점 불연속 ' + entryStep + ' / ' + maxStep,
    );
    if (!side) {
      assert(innerSeen >= 2600, '안쪽 시간 눈금 ' + innerSeen);
      assert(comparable, '일반은 기본 위상, 저사양은 --dark로 비교하세요.');
      assert.deepEqual(hidden, [], '대조 화면에서 읽히던 돌격 고리의 가림');
    }
  }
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
      projection: rimHash,
      side,
      originShift,
      entryStep,
      maxStep,
      innerSeen,
      innerVisible,
      underFloor,
      hidden: comparable ? hidden : null,
      digest: digest.digest('hex'),
      ring,
    }),
  );
} finally {
  await game.stop();
}
