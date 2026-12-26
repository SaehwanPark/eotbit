import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp } from 'node:fs/promises';
import { seals } from '../../src/domain/world/snow';
import { orders } from './expedition/snow';
import { readScenario } from './scenario';
import { PlaySession } from './session';

const game = new PlaySession();
const cloud = process.argv.includes('--dark') ? 900 : 0;
await mkdir('.playtest', { recursive: true });
const folder = await mkdtemp('.playtest/seals-');
console.log(folder);
const digest = createHash('sha256');
const seen = new Set<string>();

// 내부의 중앙값으로 채움 여부를 읽는다. 문양 윤곽과 벽화의 구분은 캡처로 따로 본다.
async function centers(id: string) {
  const png = await game.page.screenshot({ path: folder + '/' + id + '.png' });
  return game.page.evaluate(
    async (src) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(image, 0, 0);
      return window.__EOTBIT_PLAY__!.inspect().snowMarks.map(({ x, y, depth }) => {
        if (
          depth < -1 ||
          depth > 1 ||
          x < 3 ||
          y < 3 ||
          x >= image.width - 3 ||
          y >= image.height - 3
        )
          throw Error('종루 투영 범위');
        const { data } = ctx.getImageData(Math.round(x) - 3, Math.round(y) - 3, 7, 7);
        const values = [];
        for (let i = 0; i < data.length; i += 4)
          values.push(
            Math.round(0.2126 * data[i]! + 0.7152 * data[i + 1]! + 0.0722 * data[i + 2]!),
          );
        return values.sort((a, b) => a - b)[24]!;
      });
    },
    'data:image/png;base64,' + png.toString('base64'),
  );
}

async function visit(index: number, count: number) {
  const source = 'snow-' + index;
  const { seed, scene, mode, steps } = await readScenario(source);
  await game.start(seed, mode, scene);
  let door = false;
  for (const step of steps) {
    if (step.reload) break;
    if (step.input) await game.input(step.input);
    const state = await game.observe(step.ticks, false, cloud);
    assert('player' in state && state.journey);
    const { x, z, locked } = state.player;
    const done = state.journey.seals ?? [];
    if (z < -100) door = true;
    // 두 번째 봉인 뒤에는 신전까지 돌아본 후 종루를 마주한다.
    if (
      done.length !== count ||
      locked !== null ||
      Math.hypot(x, z + 54) > 0.82 ||
      (count >= 2 && !door)
    )
      continue;
    assert.deepEqual(done, orders[index - 1]!.slice(0, count));
    const keys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowLeft', 'ArrowRight'] as const;
    const inputs = keys.map((code) => ({ kind: 'key', code, down: false }) as const);
    await game.input(inputs);
    const delta = Math.atan2(-0.62 - x, 76 + z) - state.camera.yaw;
    const turn = Math.round(Math.atan2(Math.sin(delta), Math.cos(delta)) / 0.04);
    if (turn) {
      const code = turn > 0 ? 'ArrowRight' : 'ArrowLeft';
      await game.input([{ kind: 'key', code, down: true }]);
      await game.observe(Math.abs(turn), true, cloud);
      await game.input([{ kind: 'key', code, down: false }]);
    }
    await game.input([{ kind: 'pointer', x: 640, y: 304 }]);
    const aim = await game.observe(36, false, cloud);
    assert('events' in aim && aim.journey);
    const id = seals.map((s) => (done.includes(s) ? 1 : 0)).join('');
    assert(Math.abs(aim.camera.pitch - 0.11) < 0.0001);
    assert.deepEqual(aim.journey.seals ?? [], done);
    const p = {
      source,
      id,
      at: state.tick,
      turn,
      tick: aim.tick,
      x,
      z,
      yaw: aim.camera.yaw,
      pitch: aim.camera.pitch,
    };
    const levels = await centers(id);
    assert.equal(levels.length, 3);
    console.log(JSON.stringify({ ...p, levels }));
    if (process.argv.includes('--limits'))
      levels.forEach((level, i) =>
        assert(id[i] === '1' ? level >= 165 : level <= 121, '봉인 ' + id + ' ' + seals[i]),
      );
    digest.update(JSON.stringify([p, aim.player, aim.journey, aim.events]));
    seen.add(id);
    return;
  }
  throw Error(source + ' 봉인 ' + count);
}
try {
  for (const [index, count] of [
    [1, 0],
    [1, 1],
    [3, 1],
    [5, 1],
    [1, 2],
    [2, 2],
    [5, 2],
    [1, 3],
  ] as const)
    await visit(index, count);
  assert.equal(seen.size, 8);
  console.log(digest.digest('hex'));
} finally {
  await game.stop();
}
