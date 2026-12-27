import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readScenario } from './scenario';
import { PlaySession } from './session';
import { readPixels } from './pixels';
import { paths, type Route } from './trioRoutes';

type Position = { x: number; y: number; z: number };
const distance = (p: Position, q: Position) => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z);

const game = new PlaySession({ width: 1280, height: 720 });
const cloud = process.argv.includes('--dark') ? 900 : 0;
type Point = { x: number; y: number; depth: number };
function onScreen(p: Point) {
  return p.depth >= 0 && p.depth <= 1 && p.x >= 8 && p.x < 1272 && p.y >= 8 && p.y < 712;
}
function separation(p: Point, a: Point, b: Point) {
  const x = b.x - a.x,
    y = b.y - a.y;
  const t = Math.min(
    1,
    Math.max(0, ((p.x - a.x) * x + (p.y - a.y) * y) / Math.max(x * x + y * y, 1e-8)),
  );
  return Math.hypot(p.x - a.x - t * x, p.y - a.y - t * y);
}
// 0.43m 테두리와 ±0.05m 발광부까지 센다. 다른 탄과 겹친 결과는 별도 화면에서 확인한다.
async function patches(points: { center: Point; pixelsPerUnit: number }[]) {
  const png = await game.page.screenshot();
  const samples = [];
  for (const p of points) {
    const x = Math.round(p.center.x),
      y = Math.round(p.center.y);
    const radius = Math.max(7, Math.ceil(0.48 * p.pixelsPerUnit));
    const left = Math.max(0, x - radius),
      top = Math.max(0, y - radius),
      right = Math.min(1279, x + radius),
      bottom = Math.min(719, y + radius);
    const read = await readPixels(game.page, png, left, top, right - left + 1, bottom - top + 1);
    let crimson = 0,
      cyan = 0;
    for (let i = left; i <= right; i++)
      for (let j = top; j <= bottom; j++) {
        if ((i - x) ** 2 + (j - y) ** 2 > radius * radius) continue;
        const r = read(i, j, 0),
          g = read(i, j, 1),
          b = read(i, j, 2);
        if (r >= 160 && r - b >= 65 && r - g >= 78) crimson++;
        if (b >= 145 && b - r >= 38 && g - r >= 38) cyan++;
      }
    samples.push({ x, y, radius, crimson, cyan });
  }
  return samples;
}

async function inspect({ source, start, trio, down, images, baseline }: Route) {
  const { seed, mode, scene, initialSave, steps } = await readScenario(source);
  await game.start(seed, mode, scene, JSON.stringify(initialSave));
  const digest = createHash('sha256');
  const failures: string[] = [];
  game.page.on('pageerror', (e) => failures.push(e.message));
  game.page.on('console', (m) => {
    if (m.type() === 'error' || m.text().startsWith('[model]')) failures.push(m.text());
  });
  let tick = 0;
  let frames = 0,
    points = 0,
    face = 0,
    blade = 0,
    same = 0,
    warnings = 0;
  // 카메라 밖으로 검을 빼거나 땅에 묻어 겹침 수만 낮추는 경우도 구별한다.
  const pose = {
    faceOff: 0,
    tipOff: 0,
    below: 0,
    lowest: Infinity,
    across: 0,
    headStep: 0,
    tipStep: 0,
    tipTick: 0,
    windup: 0,
    warningStep: 0,
    warningPixels: 0,
    warningTick: 0,
    warningOpen: 0,
    bladeNear: 0,
    faceNear: 0,
  };
  let previous: { visor: Position; tip: Position & { center: Point } } | null = null;
  const nearest = { face: { tick: 0, px: Infinity }, blade: { tick: 0, px: Infinity } };
  const covered = {
    rays: 0,
    mantle: 0,
    rush: 0,
    rushHalf: 0,
    all: 0,
    half: 0,
    same: 0,
    consecutive: 0,
    end: 0,
  };
  let streak = 0;
  const photos = [];
  const events = [];
  let active = 0;
  const summons: number[] = [];
  const mixed: number[] = [];
  const victories: number[] = [];
  for (const step of steps) {
    if (step.reload) {
      await game.reload();
      tick = streak = 0;
      previous = null;
    }
    if (step.input) await game.input(step.input);
    const end = tick + step.ticks;
    const skip = Math.min(end, start - 1) - tick;
    if (skip > 0) {
      await game.observe(skip, true, cloud);
      tick += skip;
    }
    while (tick < end) {
      tick++;
      const row = await game.page.evaluate((cloud) => {
        const run = window.__EOTBIT_PLAY__!;
        const { tick, boss, player, events, camera, progression, enemies, practice } = run.advance(
          1,
          cloud,
        );
        const { cores, knight, signals } = run.inspect();
        const drones = enemies.filter((e) => e.id >= 1100 && e.id <= 1102 && e.hp > 0);
        return {
          tick,
          boss,
          player,
          events: events.filter((e) => e.tick === tick),
          camera,
          progression,
          practice,
          drones,
          cores,
          knight,
          signals: signals.length,
        };
      }, cloud);
      assert.equal(row.tick, tick);
      const { boss, player, camera, progression, drones, cores, knight, signals } = row;
      digest.update(JSON.stringify([tick, boss, player, camera, progression, row.events, drones]));
      for (const e of row.events) {
        if (e.type === 'DRONE_TRIO') {
          assert(boss && e.polarity !== boss.polarity && drones.length === 3);
          // 어려움의 마지막 연계는 가운데 한 기만 기사와 같은 색으로 남긴다.
          const chain = row.events.some(
            (event) => event.type === 'BOSS_CHAIN' && event.pattern === '혼색 드론',
          );
          if (chain) mixed.push(tick);
          for (const drone of drones) {
            assert.equal(drone.polarity, chain && drone.id === 1101 ? boss.polarity : e.polarity);
          }
          summons.push(tick);
        }
        if (e.type === 'BOSS_DEFEATED' && e.boss === 'eclipse') {
          assert(!boss);
          // 결투는 승리 화면 뒤에 직전 전투가 남고, 본편은 격파 직후 모델까지 사라진다.
          if (row.practice) assert.equal(row.practice.result, 'won');
          else assert(!knight && !drones.length);
          victories.push(tick);
        }
        if (
          [
            'DRONE_TRIO',
            'BOSS_SWITCH',
            'BOSS_PHASE',
            'MELEE_HIT',
            'DEFEATED',
            'CHARGE_WARNING',
            'CHARGE_START',
            'ENEMY_PARRIED',
            'BOSS_DEFEATED',
          ].includes(e.type)
        )
          events.push(e);
      }
      if (boss?.kind !== 'eclipse' || player.hp === 0) {
        previous = null;
        streak = 0;
        continue;
      }
      active++;
      assert(knight);
      const { visor, base, tip, breast } = knight;
      assert(Math.abs(distance(base, tip) - 2.1 * 1.14) < 0.0001, '기사 검 길이 ' + tick);
      if (!onScreen(visor.center)) pose.faceOff++;
      if (!onScreen(tip.center)) pose.tipOff++;
      if (tip.floor !== null) {
        const above = tip.y - tip.floor;
        if (above < 0) pose.below++;
        pose.lowest = Math.min(pose.lowest, above);
      }
      if (
        Math.min(
          separation(visor.center, base.center, tip.center),
          separation(breast.center, base.center, tip.center),
        ) < 12
      )
        pose.across++;
      if (previous) {
        const delta = distance(previous.tip, tip);
        // 돌진·쳐내기의 큰 이동에 예고 첫 틱의 검 순간 이동이 가려지지 않게 한다.
        if (boss.charge === 'warning') {
          const px = Math.hypot(
            tip.center.x - previous.tip.center.x,
            tip.center.y - previous.tip.center.y,
          );
          if (px > pose.warningPixels) {
            pose.warningPixels = px;
            pose.warningTick = tick;
          }
          if (row.events.some((e) => e.type === 'CHARGE_WARNING'))
            pose.warningOpen = Math.max(pose.warningOpen, px);
          pose.warningStep = Math.max(pose.warningStep, delta);
        }
        pose.headStep = Math.max(pose.headStep, distance(previous.visor, visor));
        if (delta > pose.tipStep) {
          pose.tipStep = delta;
          pose.tipTick = tick;
        }
      }
      previous = knight;
      if (signals) warnings++;
      if (!drones.length) {
        streak = 0;
        continue;
      }
      frames++;
      if (boss.charge === 'warning') pose.windup++;
      assert.equal(cores.length, drones.length, source + ' 드론 ' + tick);
      const visible = cores.filter((c) => onScreen(c.center));
      let hidden = false;
      for (const c of visible) {
        covered.rays += c.covered;
        covered.mantle += c.mantle;
        if (boss.charge === 'rush') {
          covered.rush += c.mantle;
          if (c.covered >= 5) covered.rushHalf++;
        }
        if (c.covered === 9) covered.all++;
        if (c.covered >= 5) {
          hidden = true;
          covered.half++;
          if (c.black === (boss.polarity === 'black')) covered.same++;
        }
        points++;
        if (c.black === (boss.polarity === 'black')) same++;
        const head = separation(c.center, knight.visor.center, knight.breast.center);
        const sword = separation(c.center, knight.base.center, knight.tip.center);
        if (head < 12) pose.faceNear++;
        if (sword < 12) pose.bladeNear++;
        if (head < 32) face++;
        if (sword < 32) blade++;
        if (head < nearest.face.px) nearest.face = { tick, px: head };
        if (sword < nearest.blade.px) nearest.blade = { tick, px: sword };
      }
      streak = hidden ? streak + 1 : 0;
      if (streak > covered.consecutive) {
        covered.consecutive = streak;
        covered.end = tick;
      }
      if (images.includes(tick)) {
        const samples = await patches(visible);
        photos.push({ tick, polarity: boss.polarity, cores: samples });
      }
    }
    if (step.expect) assert.partialDeepStrictEqual(await game.observe(), step.expect);
  }
  assert.deepEqual(mixed, 'retry' in baseline ? baseline.mixed : [], source + ' 혼색 소환');
  assert.deepEqual(summons, trio, source + ' 소환');
  assert.deepEqual(victories, down === undefined ? [] : [down], source + ' 격파');
  assert.deepEqual(
    photos.map((q) => q.tick),
    images,
  );
  assert.deepEqual(failures, []);
  if (process.argv.includes('--limits')) {
    assert.equal(pose.below + pose.faceOff, 0, source + ' 지면·시야');
    assert(pose.tipOff <= baseline.tipOff, source + ' 검 끝 이탈');
    assert(pose.tipStep <= baseline.tipStep, source + ' 검 이동');
    if ('retry' in baseline) {
      assert.deepEqual([active, frames], [baseline.active, baseline.frames], source + ' 대치·소환');
    } else {
      const close = !down;
      assert.deepEqual(
        [frames, points, same, pose.windup, warnings],
        close
          ? [baseline.frames, baseline.points, 918, 42, 122]
          : [baseline.frames, baseline.points, 1376, 84, 215],
        source + ' 드론·경고 노출',
      );
      assert(pose.headStep <= baseline.headStep, source + ' 머리 이동');
      assert(pose.across <= (close ? 12 : 109), source + ' 검과 투구·흉갑');
      assert(face <= baseline.face, source + ' 투구·흉갑과 코어');
      assert(
        blade <= Math.floor(0.8 * baseline.blade) && pose.bladeNear <= baseline.near,
        source + ' 검과 코어',
      );
    }
    assert(covered.half <= baseline.half, source + ' 코어 절반 이상 가림');
  }
  console.log(
    JSON.stringify({
      source,
      cloud,
      start,
      tick,
      digest: digest.digest('hex'),
      active,
      frames,
      points,
      same,
      face,
      blade,
      nearest,
      pose,
      covered,
      warnings,
      events,
      photos,
    }),
  );
}
try {
  for (const route of paths) await inspect(route);
} finally {
  await game.stop();
}
