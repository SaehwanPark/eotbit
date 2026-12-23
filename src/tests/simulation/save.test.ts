import { expect, it } from 'vitest';
import { newJourney } from '../../domain/progression/journey';
import { GameSave } from '../../shell/storage/gameSave';

function memory(start: string | null) {
  let current = start;
  const storage = () => ({
    getItem: () => current,
    setItem: (_key: string, value: string) => {
      current = value;
    },
  });
  return { storage, read: () => current };
}
const run = newJourney(0);
it.each([
  '{',
  '{}',
  JSON.stringify({ ...run, generatorVersion: 99 }),
  JSON.stringify({ ...run, saveVersion: 2 }),
  JSON.stringify({ ...run, kills: -2 }),
  JSON.stringify({ ...run, activated: ['entrance', 'midpoint'] }),
])('읽을 수 없는 기록은 보존한다 %#', (raw) => {
  const m = memory(raw);
  const save = new GameSave(m.storage);
  expect(save.read()).toBeNull();
  expect(save.warning).toBe('incompatible');
  expect(save.write(run)).toBe(false);
  expect(m.read()).toBe(raw);
});

it('저장소 접근이 막히면 메모리 플레이만 가능하다', () => {
  const save = new GameSave(() => {
    throw Error('unavailable');
  });
  expect(save.read()).toBeNull();
  expect(save.write(run)).toBe(false);
  expect(save.warning).toBe('unavailable');
});

it('시드 0과 미회수 잔향을 복원하고 오래된 탭에서 새 기록을 덮어쓰지 않는다', () => {
  const m = memory(null),
    a = new GameSave(m.storage),
    b = new GameSave(m.storage);
  expect(a.read()).toBeNull();
  expect(b.read()).toBeNull();
  const snapshot = { ...run, echo: { x: 1, z: -40, amount: 12 } };
  expect(a.write(snapshot)).toBe(true);
  expect(b.write(run)).toBe(false);
  expect(b.warning).toBe('conflict');
  expect(new GameSave(m.storage).read()).toEqual(snapshot);
});

it('파수꾼만 잡은 이전 기록에 클리어 횟수와 엔딩 기본값을 채운다', () => {
  const old = {
    ...run,
    bosses: { monolith: true, eclipse: false },
    clears: undefined,
    shortcutOpen: undefined,
    ending: undefined,
  };
  const m = memory(JSON.stringify(old));
  const save = new GameSave(m.storage);
  const restored = save.read();
  expect(restored).toEqual({ ...old, clears: 0, ending: false, shortcutOpen: false });
  expect(m.read()).toBe(JSON.stringify(old));
});

it.each([
  { ending: true },
  { shortcutOpen: true },
  { bosses: { monolith: true, eclipse: true } },
  { bosses: { monolith: false, eclipse: true }, clears: 1, ending: true },
  { build: { ...run.build, split: true } },
  { build: { ...run.build, cores: { white: 'afterimage', black: null } } },
])('모순된 보상이나 엔딩 기록은 보존하고 사용하지 않는다 %#', (change) => {
  const raw = JSON.stringify({ ...run, ...change });
  const m = memory(raw);
  const save = new GameSave(m.storage);
  expect(save.read()).toBeNull();
  expect(save.write(run)).toBe(false);
  expect(m.read()).toBe(raw);
});
