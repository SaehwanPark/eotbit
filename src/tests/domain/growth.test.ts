import { expect, it } from 'vitest';
import {
  attributes,
  effective,
  equipCore,
  forge,
  initialBuild,
  level,
  levelUp,
} from '../../domain/progression/growth';

it('첫 3콤보의 공명치를 생명력에 쓰면 체력과 회복량이 오른다', () => {
  const result = levelUp(initialBuild, 'vit', 450)!;
  expect(result.balance).toBe(250);
  expect(level(result.build.stats)).toBe(2);
  expect(attributes(result.build)).toMatchObject({ maxHp: 110, heal: 46 });
  expect(levelUp(initialBuild, 'vit', 199)).toBeNull();
  expect(initialBuild.stats.vit).toBe(10);
});

it('두 소프트 캡의 앞뒤에서 증가폭이 달라지고 극성 보너스는 1을 넘지 않는다', () => {
  expect([19, 20, 21, 35, 36].map((n) => effective(n))).toEqual([9, 10, 10.5, 17.5, 17.7]);
  expect(effective(31, 30)).toBe(15.2);
  const max = { ...initialBuild, stats: { ...initialBuild.stats, pol: 99 } };
  expect(attributes(max).oppositeBonus).toBe(1);
  expect(levelUp(max, 'pol', 1e6)).toBeNull();
});

it('검 강화는 지정한 색의 결정만 쓰며 코어 하나는 한 슬롯에만 장착한다', () => {
  const stock = { ...initialBuild, crystals: { white: 1, black: 0 } };
  expect(forge(stock, 'black')).toBeNull();
  const plus = forge(stock, 'white')!;
  expect(plus).toMatchObject({ saber: 1, crystals: { white: 0, black: 0 } });
  const bosses = { monolith: true, eclipse: false };
  expect(equipCore(plus, bosses, 'white', 'afterimage')).toBeNull();
  const white = equipCore(plus, bosses, 'white', 'guardian')!;
  expect(equipCore(white, bosses, 'black', 'guardian')?.cores).toEqual({
    white: null,
    black: 'guardian',
  });
  expect(white.cores).toEqual({ white: 'guardian', black: null });
});
