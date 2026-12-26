import assert from 'node:assert/strict';
import { readScenario } from './scenario';
import { PlaySession } from './session';

const game = new PlaySession();
const cases = [
  ['tools/play/scenarios/defense.json', [90, 102, 168]],
  ['episode-1-2026', [543, 559, 743, 1545, 1680, 1725]],
  ['episode-1-2026-side', [2207, 2500]],
  ['tools/play/scenarios/field-trio.json', [1223, 1244]],
  ['tools/play/scenarios/saber-eclipse.json', [1166, 1204, 1242]],
] as const;

async function measure(source: string, ticks: readonly number[]) {
  const { seed, mode, scene, steps, initialSave } = await readScenario(source);
  await game.start(seed, mode, scene, JSON.stringify(initialSave));
  let tick = 0;
  for (const step of steps) {
    assert(!step.reload);
    if (step.input) await game.input(step.input);
    const end = tick + step.ticks;
    for (const target of ticks.filter((t) => t > tick && t <= end)) {
      const state = await game.observe(target - tick);
      assert('events' in state);
      const pose = await game.page.evaluate(() => window.__EOTBIT_PLAY__!.inspect());
      assert.equal(state.tick, target);
      assert.equal(pose.tick, target);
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
        }),
      );
      if (process.env['EOTBIT_COMPARE'] !== '1') {
        assert(delta < 0.001, '발사점이 코어와 일치하지 않습니다.');
        assert(angle < 0.1, '발사 방향과 조준축이 다릅니다.');
      }
      tick = target;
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
