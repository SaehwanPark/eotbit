import { it, expect } from 'vitest';
import { highlandJourney, newJourney, type Journey } from '../../domain/progression/journey';
import { travelTo } from '../../domain/progression/travel';
import { World } from '../../simulation/worldRuntime';
import { GameSave } from '../../shell/storage/gameSave';

const cleared: Journey = {
  ...highlandJourney(4),
  clears: 1,
  bosses: { monolith: true, eclipse: true },
  shortcutOpen: true,
  echo: { x: 0, z: 5, amount: 333 },
};
const coast = travelTo(cleared, 2, 'entrance')!;
function enter(data: Journey) {
  return new World(data.seed, () => {}, 'field', data);
}
it('미개방 장과 휴식하지 않은 비석으로 이동할 수 없다', () => {
  expect(travelTo(newJourney(4), 2, 'entrance')).toBeNull();
  expect(travelTo(coast, 1, 'threshold')).toBeNull();
});
it('같은 좌표를 지나도 원래 장에서만 메아리를 회수하고 지름길을 복원한다', () => {
  const w = enter(coast);
  w.campaign!.collect(w);
  expect(w.rewards.resonance).toBe(0);
  const back = enter(travelTo(w.campaign!.snapshot(), 1, 'entrance')!);
  expect(back.campaign!.data.shortcutOpen).toBe(true);
  back.campaign!.collect(back);
  back.campaign!.collect(back);
  expect(back.rewards.resonance).toBe(333);
});
it('다른 장에서 재사망하면 가장 최근 메아리 하나만 남는다', () => {
  const w = enter(coast);
  w.rewards.resonance = 79;
  w.campaign!.fall(w);
  expect(w.campaign!.data.echo).toEqual({ x: 0, z: 5, stageId: 2, amount: 79 });
  const back = enter(travelTo(w.campaign!.snapshot(), 1, 'entrance')!);
  back.campaign!.collect(back);
  expect(back.rewards.resonance).toBe(0);
  back.campaign!.fall(back);
  expect(back.campaign!.data.echo).toBeNull();
});
it('목적지 기록 실패 시 이전 진행을 두고 같은 저장을 재시도한다', () => {
  const old = JSON.stringify(cleared);
  let raw = old,
    fail = true;
  const store = new GameSave(() => ({
    getItem: () => raw,
    setItem: (_, v) => {
      if (fail) throw Error('full');
      raw = v;
    },
  }));
  store.read();
  expect(store.write(coast)).toBe(false);
  expect(raw).toBe(old);
  fail = false;
  expect(store.retry(coast)).toBe(true);
  expect(store.read()).toEqual(coast);
});
