import assert from 'node:assert/strict';
import { readScenario } from './scenario';
import { PlaySession } from './session';
import { readPixels } from './pixels';

const game = new PlaySession();
const cases = [
  ['tools/play/scenarios/defense.json', [90, 102, 168]],
  ['episode-1-2026', [543, 559, 743, 1545, 1680, 1725]],
  ['episode-1-2026-side', [2207, 2500]],
  ['tools/play/scenarios/field-trio.json', [1223, 1244]],
  ['tools/play/scenarios/saber-eclipse.json', [1166, 1204, 1242]],
] as const;

// 발사 전 정면의 색과 측면 장갑 사이로 드러나는 코어를 최종 화면에서 확인한다.
const checks = [
  ['tools/play/scenarios/defense.json', 84, 623, 14, 'white'],
  ['tools/play/scenarios/defense.json', 89, 623, 14, 'white'],
  ['tools/play/scenarios/defense.json', 167, 623, 14, 'black'],
  ['episode-1-2026', 542, 460, 14, 'white'],
  ['episode-1-2026-side', 2206, 605, 20, 'black'],
  ['tools/play/scenarios/saber-eclipse.json', 1204, 212, 35, 'black'],
  ['tools/play/scenarios/saber-eclipse.json', 1204, 1097, 35, 'black'],
] as const;

async function colorArea(center: { x: number; y: number }, radius: number) {
  const x = Math.round(center.x),
    y = Math.round(center.y);
  const sample = await readPixels(
    game.page,
    await game.page.screenshot(),
    x - radius,
    y - radius,
    2 * radius + 1,
    2 * radius + 1,
  );
  let black = 0,
    white = 0;
  for (let row = y - radius; row <= y + radius; row++) {
    for (let col = x - radius; col <= x + radius; col++) {
      if ((col - center.x) ** 2 + (row - center.y) ** 2 > radius * radius) continue;
      const r = sample(col, row, 0),
        g = sample(col, row, 1),
        b = sample(col, row, 2);
      if (r - b >= 65 && r - g >= 78 && r >= 160) black++;
      if (b - r >= 38 && g - r >= 38 && b >= 145) white++;
    }
  }
  return { black, white };
}

async function measure(source: string, ticks: readonly number[]) {
  const { seed, mode, scene, steps, initialSave } = await readScenario(source);
  await game.start(seed, mode, scene, JSON.stringify(initialSave));
  const visibility = checks.filter(([name]) => name === source);
  const points = [...new Set([...ticks, ...visibility.map(([, t]) => t)])].sort((a, b) => a - b);
  let tick = 0;
  for (const step of steps) {
    assert(!step.reload);
    if (step.input) await game.input(step.input);
    const end = tick + step.ticks;
    for (const target of points.filter((t) => t > tick && t <= end)) {
      const state = await game.observe(target - tick);
      assert('events' in state);
      const pose = await game.page.evaluate(() => window.__EOTBIT_PLAY__!.inspect());
      assert.equal(state.tick, target);
      assert.equal(pose.tick, target);
      tick = target;
      for (const [, at, x, radius, color] of visibility) {
        if (at !== target) continue;
        const visible = pose.cores.filter(
          ({ center }) =>
            center.depth >= 0 &&
            center.depth <= 1 &&
            center.x >= radius &&
            center.x < 1280 - radius &&
            center.y >= radius &&
            center.y < 720 - radius,
        );
        assert(visible.length > 0);
        const { center } = visible.reduce((a, b) =>
          Math.abs(a.center.x - x) < Math.abs(b.center.x - x) ? a : b,
        );
        assert(Math.abs(center.x - x) <= radius, '예상 지점의 드론을 찾을 수 없습니다.');
        const area = await colorArea(center, radius);
        console.log('코어', source, target, x, area);
        if (process.env['EOTBIT_COMPARE'] !== '1')
          assert(area[color] >= radius * 2, '드론 코어의 속성색이 사라졌습니다.');
      }
      if (!ticks.includes(target)) continue;
      const event = state.events.find((e) => e.tick === target && e.type === 'VOLLEY');
      assert(event?.type === 'VOLLEY', '일제 사격이 없는 틱 ' + target);
      const distance = (p: { x: number; z: number }) => Math.hypot(p.x - event.x, p.z - event.z);
      const shots = pose.shots.filter((s) => distance(s.previous) < 0.001);
      assert(shots.length > 0 && shots.length % 2 === 1);
      // 훈련장의 부채꼴은 같은 색 탄이 양 끝에도 있다. 슬롯 순서 대신 속도의 합으로 중심을 찾는다.
      const vx = shots.reduce((v, s) => v + s.velocity.x, 0);
      const vz = shots.reduce((v, s) => v + s.velocity.z, 0);
      const score = (v: { x: number; z: number }) => vx * v.x + vz * v.z;
      const central = shots.reduce((a, b) => (score(a.velocity) > score(b.velocity) ? a : b));
      assert.equal(central.black, event.polarity === 'black');
      const core = pose.cores.reduce((a, b) => (distance(a) < distance(b) ? a : b));
      const enemy = state.enemies.find((e) => distance(e) < 0.001 && e.hp > 0);
      assert(enemy);
      assert.equal(core.black, enemy.polarity === 'black');
      const lens = pose.lenses.find((light) => distance(light) < 0.001);
      const locked = state.player.locked === enemy.id;
      const marker = locked
        ? await game.page.locator('.target.locked:not([hidden])').boundingBox()
        : null;
      const offset = marker && Math.hypot(marker.x - core.center.x, marker.y - core.center.y);
      const v = central.velocity;
      const delta = Math.hypot(distance(core), core.y - central.previous.y);
      const dot = (core.dx * v.x + core.dy * v.y + core.dz * v.z) / Math.hypot(v.x, v.y, v.z);
      const angle = (Math.acos(Math.max(-1, Math.min(1, dot))) * 180) / Math.PI;
      console.log(
        JSON.stringify({
          source,
          target,
          count: shots.length,
          enemy: enemy.polarity,
          polarity: event.polarity,
          delta,
          angle,
          lens: lens?.black,
          locked,
          offset,
        }),
      );
      if (process.env['EOTBIT_COMPARE'] !== '1') {
        assert(lens && lens.black === central.black, '발사구와 가운데 탄의 속성이 다릅니다.');
        if (
          locked &&
          core.center.x >= 0 &&
          core.center.x <= 1280 &&
          core.center.y >= 0 &&
          core.center.y <= 720
        )
          assert(offset !== null && offset < 1, '고정 마커와 코어 중심이 한 픽셀 이상 어긋납니다.');
        assert(delta < 0.001, '발사점이 코어와 일치하지 않습니다.');
        assert(angle < 0.1, '발사 방향과 조준축이 다릅니다.');
      }
    }
    if (tick === ticks.at(-1)) return;
    if (tick < end) await game.observe(end - tick, true);
    tick = end;
  }
  throw Error(source + ' 입력이 끝났습니다.');
}
try {
  for (const [source, ticks] of cases) await measure(source, ticks);
} finally {
  await game.stop();
}
