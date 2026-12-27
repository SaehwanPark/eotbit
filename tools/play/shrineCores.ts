import assert from 'node:assert/strict';
import { PlaySession } from './session';

const game = new PlaySession();
try {
  await game.start(2026, 'field', 'complete');
  const press = async (key: string) => {
    await game.page.keyboard.press(key);
    return game.observe(1);
  };
  const shrine = game.page.locator('#shrine');
  const preview = () =>
    shrine
      .locator('tbody tr')
      .evaluateAll((rows) =>
        rows.map((row) => Array.from(row.children, (cell) => cell.textContent)),
      );
  await game.observe(1);
  await press('KeyQ');
  await press('ArrowUp');
  await press('ArrowUp');
  assert.deepEqual(await preview(), [
    ['흰칼', '별', '유지'],
    ['검은칼', '새벽', '→ 비어 있음'],
  ]);
  const before = await press('ArrowUp');
  assert.partialDeepStrictEqual(before, {
    journey: { build: { cores: { white: 'star', black: 'dawn' } } },
  });
  assert.deepEqual(await preview(), [
    ['흰칼', '별', '→ 새벽'],
    ['검은칼', '새벽', '→ 비어 있음'],
  ]);
  assert.equal(await shrine.getByRole('listitem').count(), 8);
  const after = await press('Enter');
  const build = { cores: { white: 'dawn', black: null } };
  assert.partialDeepStrictEqual(after, { journey: { build } });
  const saved = await game.page.evaluate(() => localStorage.getItem('eotbit.dev.2026'));
  assert(saved);
  assert.partialDeepStrictEqual(JSON.parse(saved), { build });
  assert.deepEqual(await preview(), [
    ['흰칼', '새벽', '→ 비어 있음'],
    ['검은칼', '비어 있음', '유지'],
  ]);
} finally {
  await game.stop();
}
