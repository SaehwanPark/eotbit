import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp } from 'node:fs/promises';
import { bridgeLane, type Side } from '../../src/domain/world/capital';
import { PlaySession } from './session';

const game = new PlaySession();
const hash = createHash('sha256');
const cloud = process.argv.includes('--dark') ? 900 : 0;
const frames = process.argv.includes('--frames');
await mkdir('.playtest', { recursive: true });
const folder = await mkdtemp('.playtest/roof-');
console.log(folder);

// 같은 폭의 두 침수 구간에서 양쪽을 일부러 밟는다. 직전 고정 지붕에 돌아오는 순간의 높이도 읽는다.
async function cross(lane: Side, second: boolean, dx: number, dy: number) {
  await game.reset();
  const right = lane === 'right';
  const down = right ? (second ? 542 : 302) : 422;
  const start = right && second ? 362 : 253;
  const key = right ? 'KeyD' : 'KeyA';
  const id = [lane, second ? 2 : 1, dy].join('-');
  await game.input([{ kind: 'key', code: 'KeyW', down: true }]);
  await game.observe(227);
  await game.input([
    { kind: 'key', code: 'KeyW', down: false },
    { kind: 'key', code: key, down: true },
  ]);
  await game.observe(26);
  await game.input([{ kind: 'key', code: key, down: false }]);
  if (start > 253) await game.observe(start - 253);
  const distance = second ? 168 : 37;
  await game.input([{ kind: 'key', code: 'KeyW', down: true }]);
  let anchor;
  const nearEdge = second ? 140 : 0;
  await game.observe(nearEdge);
  for (let i = nearEdge; i <= distance; i++) {
    const s = await game.observe(i === nearEdge ? 0 : 1, false, cloud);
    assert('player' in s && !s.player.airborne && s.player.hp === 210, id + ' ' + s.tick);
    if (bridgeLane(s.player) === 'fixed') anchor = { x: s.player.x, z: s.player.z };
  }
  assert(
    anchor && Math.abs(anchor.z + (second ? 26 : 14)) < 0.09,
    id + ' 고정석 ' + JSON.stringify(anchor),
  );
  await game.input([{ kind: 'key', code: 'KeyW', down: false }]);
  if (down > start + distance + 1) await game.observe(down - start - distance - 1);
  await game.input([{ kind: 'pointer', x: 640 + dx, y: 360 + dy }]);
  const eyes = [],
    heads = [],
    feet = [];
  for (let t = down; t <= down + 51; t++) {
    const s = await game.observe(1, false, cloud);
    assert('player' in s && s.field?.clock && s.tick === t);
    const { player, events, camera, field } = s;
    assert.equal(player.locked, null);
    hash.update(JSON.stringify([id, t, player, events, camera, field.clock]));
    const v = await game.page.evaluate(() => window.__EOTBIT_PLAY__!.inspect().view);
    eyes.push(v.eye[1]!);
    if (t < down + 36) {
      assert(
        player.airborne &&
          bridgeLane(player) === lane &&
          field.clock?.down === lane &&
          player.hp === 210,
        id + ' ' + t,
      );
    } else {
      assert(!player.airborne && player.hp === 178.5);
      assert.deepEqual({ x: player.x, z: player.z }, anchor);
      assert(events.some((e) => e.type === 'RETRY' && e.tick === down + 36 && e.damage === 31.5));
      heads.push(v.crown.y);
      feet.push(v.feet.y);
    }
    if (frames && [0, 28, 35, 36, 51].includes(t - down))
      await game.page.screenshot({ path: folder + '/' + id + '-' + t + '.png' });
  }
  const eye = Math.min(...eyes),
    head = Math.min(...heads),
    foot = Math.max(...feet);
  console.log(
    JSON.stringify({ id, down, anchor, below: eyes.filter((h) => h < 0).length, eye, head, foot }),
  );
  if (process.argv.includes('--limits'))
    assert(eye > 0.1 && head > 0 && foot < 720, id + ' 복귀 직후의 구도');
}
try {
  await game.start(2026, 'field', 'capital');
  for (const lane of ['left', 'right'] as const)
    for (const second of [false, true])
      for (const [x, y] of [
        [0, 0],
        [-160, -110],
        [200, 106],
      ] as const)
        await cross(lane, second, x, y);
  console.log(hash.digest('hex'));
} finally {
  await game.stop();
}
