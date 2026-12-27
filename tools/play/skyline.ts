import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readScenario } from './scenario';
import { PlaySession } from './session';

const game = new PlaySession();
const cloud = process.argv.includes('--dark') ? 900 : 0;
type Point = { x: number; y: number; depth: number };

// 걷는 면의 네 변과 양쪽 이동 한계를 따로 센다. 멀리 있는 표식과 가장자리에서 잘린 것은 구별한다.
async function coverage(edge: Point[], markers: Point[]) {
  const src = 'data:image/png;base64,' + (await game.page.screenshot()).toString('base64');
  return game.page.evaluate(
    async ({ src, edge, markers }) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
      ctx.drawImage(image, 0, 0);
      return [edge, markers].map((points, set) => {
        let target = 0,
          count = 0;
        for (const p of points) {
          const x = Math.round(p.x),
            y = Math.round(p.y);
          if (
            x < 3 ||
            x >= canvas.width - 3 ||
            y < 3 ||
            y >= canvas.height - 3 ||
            p.depth < 0 ||
            p.depth > 1
          )
            continue;
          count++;
          const patch = ctx.getImageData(x - 3, y - 3, 7, 7).data;
          for (let i = 0; i < patch.length; i += 4) {
            const r = patch[i]!,
              g = patch[i + 1]!,
              b = patch[i + 2]!;
            if (
              set === 0
                ? g >= 157 && b >= 164 && g - r >= 32 && b - r >= 38
                : r >= 182 && g >= 118 && r - b >= 46 && g - b >= 20
            ) {
              target++;
              break;
            }
          }
        }
        return { target, count };
      });
    },
    { src, edge, markers },
  );
}

const seed = process.argv.includes('--alternate') ? 4 : 2026;
try {
  for (const route of ['rescue', 'stair', 'lower-turn', 'summit', 'sky']) {
    const source = route + '-' + seed;
    const { mode, scene, steps } = await readScenario(
      route === 'lower-turn' ? 'tools/play/scenarios/lower-turn.json' : source,
    );
    await game.start(seed, mode, scene);
    const hash = createHash('sha256');
    const limits = [0, 0, 0];
    const checks = [];
    const blocked: number[][] = [];
    const edge = { target: 0, count: 0 },
      ends = { target: 0, count: 0 };
    const critical =
      route === 'rescue'
        ? [300, 360, 420, 429, 444, 450, 451, 471]
        : route === 'stair'
          ? [46, 125, 612, 663, 682, 1634]
          : [];
    let tick = 0,
      total = 0,
      inspected = 0,
      moving = 0,
      error = 0,
      reloaded = false,
      origin = 0,
      frames = 0;
    for (const step of steps) {
      if (step.reload) {
        assert(route === 'sky' && !reloaded);
        await game.reload();
        reloaded = true;
        tick = 0;
      }
      if (step.input) await game.input(step.input);
      const end = tick + step.ticks;
      while (tick < end) {
        let next = critical.find((t) => t > tick) ?? end;
        if (
          route === 'lower-turn' ||
          (route === 'rescue' && tick >= 300) ||
          (route === 'stair' && (tick < 200 || (tick >= 575 && tick < 685)))
        )
          next = tick + 1;
        else if (route === 'stair' || route === 'rescue') next = Math.min(next, tick + 15);
        const n = Math.min(end, next) - tick;
        const state = await game.observe(n, false, cloud);
        tick += n;
        total += n;
        assert('events' in state && state.field && state.journey && state.tick === tick);
        if (tick === end && step.expect) assert.partialDeepStrictEqual(state, step.expect);
        const { player, events, camera, journey, field, boss } = state;
        assert(!events.some((e) => e.type === 'RETRY' || e.type === 'CLIFF_FALL'));
        if (route === 'sky' && reloaded) assert(journey.shortcutOpen);
        const { view, sky } = await game.page.evaluate(() => {
          const { sky, view } = window.__EOTBIT_PLAY__!.inspect();
          return { sky, view };
        });
        assert(sky);
        hash.update(
          JSON.stringify([
            tick,
            player,
            camera,
            journey,
            events,
            boss,
            view,
            sky.safe,
            sky.standing,
          ]),
        );
        frames++;
        if (sky.hidden.length) blocked.push([tick, ...sky.hidden]);
        for (const [i, b] of sky.batches.entries()) {
          assert(b.count <= b.limit, source + ' ' + tick + ' 묶음 ' + i);
          limits[i] = Math.max(limits[i]!, b.count);
        }
        for (const path of sky.paths) {
          if (path.lower) continue;
          for (const p of path.moving) {
            assert(p.error !== null && p.error < 1e-4, source + ' ' + tick + ' 이동석');
            error = Math.max(error, p.error);
            moving++;
          }
        }
        if (critical.includes(tick)) {
          checks.push({
            tick,
            standing: sky.standing,
            eye: view.eye,
            vent: sky.paths[0]?.vent,
            canDash: player.canDash,
          });
          inspected++;
        }
        if (route === 'rescue') {
          assert.equal(player.locked, null);
          if (tick === 444) origin = player.z;
          if (tick >= 445 && tick <= 450)
            assert(Math.abs(origin - player.z - (tick - 444) * 0.5) < 1e-6);
          if (tick >= 445 && tick < 471) assert.equal(player.canDash, false);
          if (tick === 451) assert(Math.abs(origin - player.z - 3) < 0.1);
          if (tick === 471) {
            assert.deepEqual(sky.standing, [0, 1]);
            assert(player.canDash && !player.airborne);
          }
          if ((tick >= 300 && tick % 5 === 0) || tick === 471) {
            const first = sky.paths.find((p) => p.index === 0)!.moving[0]!;
            if (tick === 300 || tick === 420)
              assert(Math.abs(first.x - (tick === 300 ? 0.66 : -0.66)) < 1e-6);
            const [a, b] = await coverage(first.edge, first.markers);
            edge.target += a!.target;
            edge.count += a!.count;
            ends.target += b!.target;
            ends.count += b!.count;
          }
        }
        if (route === 'stair') {
          assert.equal(player.locked, null);
          if (tick === 46)
            assert(
              events.some(
                (e) => e.type === 'LOWER_LANDING' && e.tick === 46 && Math.abs(e.drop - 3.2) < 1e-5,
              ),
            );
          if (tick >= 125 && tick <= 612) {
            const path = sky.paths.find((p) => p.index === 2)!;
            assert(
              path.lower &&
                path.vent.depth < 1 &&
                path.vent.x > 0 &&
                path.vent.x < 1280 &&
                path.vent.y > 0 &&
                path.vent.y < 720,
              '바람샘 ' + tick,
            );
          }
          if (tick === 663 || tick === 682) assert.deepEqual(sky.standing, [2, 0]);
          if (tick === 1634) assert.deepEqual(sky.standing, [2, 8]);
        }
        if (route === 'lower-turn' && tick >= 46) {
          assert.equal(player.locked, null);
          const yaw = Math.min(157, tick - 46) * 0.04;
          assert(Math.abs(Math.sin(camera.yaw - yaw)) < 1e-6 && Math.cos(camera.yaw - yaw) > 0.99);
          assert(sky.paths.some((p) => p.index === 2 && p.lower));
        }
        if (route === 'summit' && tick === 1163) assert(boss?.elevated);
        if (route === 'sky' && reloaded && tick === 277) assert.equal(field.site, 5);
      }
    }
    assert.equal(inspected, critical.length);
    if (route === 'sky') assert(reloaded);
    if (process.argv.includes('--limits')) {
      assert.deepEqual(blocked, [], source + ' 하층 시야');
      if (route === 'rescue') {
        assert.equal(ends.target, 72, '이동 끝 표식');
        assert(edge.target >= 0.9 * edge.count && edge.count === 864, '첫 부유석 네 변');
      }
    }
    console.log(
      JSON.stringify({
        source,
        cloud,
        total,
        tick,
        frames,
        moving,
        error,
        limits,
        blocked,
        reloaded,
        edge,
        ends,
        digest: hash.digest('hex'),
        ...(process.argv.includes('--frames') ? { checks } : {}),
      }),
    );
  }
} finally {
  await game.stop();
}
