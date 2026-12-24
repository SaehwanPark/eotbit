import { windcrestExit } from '../../domain/progression/episode';
import { expect, it } from 'vitest';
import { highlandJourney } from '../../domain/progression/journey';
import { generatorVersion } from '../../domain/world/graph';
import { World } from '../../simulation/worldRuntime';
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
const run = highlandJourney(0);
it.each([
  '{',
  '{}',
  JSON.stringify({ ...run, generatorVersion: 99 }),
  JSON.stringify({ ...run, saveVersion: 99 }),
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

it.each([1, 2, 3])(
  '생성기 %i의 비석, 장비, 처치, 메아리와 개방 상태를 생성기 5에서 보존한다',
  (version) => {
    const progress = {
      ...run,
      saveVersion: 1,
      archive: undefined,
      introSeen: undefined,
      completions: undefined,
      generatorVersion: version,
      checkpoint: 'midpoint',
      activated: ['entrance', 'midpoint'],
      bosses: { monolith: true, eclipse: false },
      clears: 1,
      kills: 75,
      corridorClaimed: true,
      heals: 3,
      resonance: 430,
      shortcutOpen: version === 3 ? true : undefined,
      build: {
        ...run.build,
        saber: 4,
        split: true,
        cores: { white: 'guardian', black: 'afterimage' },
      },
      echo: { x: 160, z: -146, amount: 325, layer: 'lower' },
    };
    const m = memory(JSON.stringify(progress));
    const port = new GameSave(m.storage);
    const saved = port.read()!;
    const world = new World(saved.seed, () => {}, 'field', saved);
    const site = world.field!.current;
    expect(site.kind).toBe('midpoint');
    expect(world.campaign!.snapshot()).toEqual({
      ...progress,
      saveVersion: 2,
      archive: [],
      introSeen: true,
      completions: 0,
      generatorVersion,
      shortcutOpen: version === 3,
      echo: { x: site.x, z: site.z, amount: 325 },
    });
    expect(world.fighter.build).toEqual(progress.build);
    world.x = site.x;
    world.z = site.z;
    world.campaign!.collect(world);
    expect(port.write(world.campaign!.snapshot())).toBe(true);
    expect(new GameSave(m.storage).read()).toMatchObject({ echo: null, resonance: 755 });
  },
);

it.each([3, 4])('생성기 %i의 다리가 돌아가도 같은 층에서만 메아리를 회수한다', (version) => {
  for (const layer of ['lower', 'upper']) {
    const echo = { x: 164.95827061406166, z: -135.12286924489004, amount: 327, layer };
    const m = memory(
      JSON.stringify({
        ...highlandJourney(2026),
        saveVersion: 1,
        archive: undefined,
        introSeen: undefined,
        completions: undefined,
        generatorVersion: version,
        echo,
      }),
    );
    const saved = new GameSave(m.storage).read()!;
    const world = new World(2026, () => {}, 'field', saved);
    const { x, z, y } = world.field!.traversal.terraces[0]!;
    expect(saved.echo).toEqual({ ...echo, x, z });
    Object.assign(world, { x, z, ground: layer === 'upper' ? y - 3.15 : y });
    world.campaign!.collect(world);
    expect(world.rewards.resonance).toBe(0);
    world.ground = layer === 'upper' ? y : y - 3.15;
    world.campaign!.collect(world);
    expect(world.rewards.resonance).toBe(327);
  }
});

it('이전 도로에 생긴 협곡 안의 메아리를 입구 고정석에서 한 번만 회수한다', () => {
  const seed = 4;
  const field = new World(seed, () => {}, 'field').field!;
  const bridge = field.traversal.sections.find((s) => s.kind === 'causeway')!;
  const [entry, second] = bridge.stones;
  const echo = { x: (entry!.x + second!.x) / 2, z: (entry!.z + second!.z) / 2, amount: 209 };
  expect(field.traversal.gap(echo)).toBe(true);
  const m = memory(
    JSON.stringify({
      ...highlandJourney(seed),
      saveVersion: 1,
      archive: undefined,
      introSeen: undefined,
      completions: undefined,
      generatorVersion: 4,
      echo,
    }),
  );
  const port = new GameSave(m.storage);
  const restored = new World(seed, () => {}, 'field', port.read()!);
  const { x, z, y } = entry!;
  expect(restored.campaign!.data.echo).toEqual({ x, z, amount: 209 });
  Object.assign(restored, { x, z, ground: y });
  restored.campaign!.collect(restored);
  restored.campaign!.collect(restored);
  expect(port.write(restored.campaign!.snapshot())).toBe(true);
  expect(new GameSave(m.storage).read()).toMatchObject({
    generatorVersion,
    echo: null,
    resonance: 209,
  });
});

it.each([
  { clears: 0, eclipse: false, ending: false, exit: 1 },
  { clears: 1, eclipse: true, ending: true, exit: 2 },
  { clears: 1, eclipse: true, ending: false, exit: 2 },
  { clears: 1, eclipse: false, ending: false, exit: 1 },
])(
  '등반 저장의 두 번째 로드에도 장 해금과 완주를 분리한다 %#',
  ({ clears, eclipse, ending, exit }) => {
    const old = {
      ...highlandJourney(2026),
      saveVersion: 1,
      archive: undefined,
      introSeen: undefined,
      completions: undefined,
      clears,
      ending,
      bosses: { monolith: eclipse, eclipse },
      echo: { x: 0, z: -25, amount: 123 },
      build: { ...run.build, split: clears > 0 },
    };
    const raw = JSON.stringify(old);
    const m = memory(raw);
    const save = new GameSave(m.storage);
    const migrated = save.read()!;
    expect(m.read()).toBe(raw);
    expect(migrated).toEqual({
      ...old,
      saveVersion: 2,
      archive: [],
      introSeen: true,
      completions: 0,
    });
    expect(save.write(migrated)).toBe(true);
    const again = new GameSave(m.storage).read()!;
    expect(again).toEqual(migrated);
    expect(windcrestExit(again.bosses)).toBe(exit);
  },
);

it('등급 없는 기록은 과거 완주를 추정하지 않고 쉬움으로 이어 간다', () => {
  const raw = JSON.stringify({ ...run, clears: 2, completions: 1, rating: undefined });
  const m = memory(raw);
  expect(new GameSave(m.storage).read()).toMatchObject({
    completions: 1,
    clears: 2,
    rating: { difficulty: 'easy', lowest: 'easy', best: null },
  });
  expect(m.read()).toBe(raw);
});
