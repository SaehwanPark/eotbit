import { names as difficultyNames } from './difficulty';
import { duels } from '../../domain/progression/practice';
import { chapterNames } from '../../domain/progression/episode';
import { offense, stamina } from '../../domain/combat/constants';
import { previewCoreChange, unlocked } from '../../domain/progression/journey';
import {
  attributes,
  forgeCost,
  level,
  levelCost,
  levelUp,
  type Build,
  type Core,
  type Stat,
} from '../../domain/progression/growth';
import { rows, type ShrineRow } from '../../simulation/field/campaign';
import type { World } from '../../simulation/worldRuntime';

const names: Record<ShrineRow, string> = {
  vit: '생명력',
  end: '지구력',
  str: '칼힘',
  res: '흡수력',
  pol: '엇빛',
  forgeWhite: '강화 · 흰 결정',
  forgeBlack: '강화 · 검은 결정',
  white: '흰칼 빛씨',
  black: '검은칼 빛씨',
  chip: '해방 방식',
};
const cores: Record<Core, string> = {
  dawn: '새벽',
  star: '별',
  gold: '금',
  frost: '서리',
  ember: '불돌',
  guardian: '지킴',
  afterimage: '그늘바람',
  tide: '물결',
};

const coreDescriptions: Record<Core, string> = {
  guardian: '지킴빛씨 · 빔 흡수 시 기력 소모 −20%, 완벽 흡수 시 추가 충전량 +20%',
  afterimage: '그늘바람의 빛씨 · 적중 직후 칼을 바꾸면 기력 +6, 2초간 반대 색 피해 +20%',
  tide: '물결빛씨 · 완벽 흡수 후 반대 검으로 전환할 때 게이지 +5',
  ember: '불돌빛씨 · 내려치기 첫 적중으로 기력 5 회복',
  frost: '서리빛씨 · 쳐내기 뒤 2초 안의 첫 약공격 강인도 피해 +30%',
  gold: '금빛씨 · 같은 색 세 번 처치 시 체력 5% 회복',
  star: '별빛씨 · 공중 전환 후 첫 내려치기 피해 +15%',
  dawn: '새벽빛씨 · 해방 첫 적중 시 반대 게이지 +10',
};

function line(text: string, value?: string) {
  const item = document.createElement('div');
  item.textContent = text;
  if (value !== undefined) {
    const number = document.createElement('b');
    number.textContent = value;
    item.append(number);
  }
  return item;
}

function value(build: Build, key: ShrineRow) {
  switch (key) {
    case 'white':
    case 'black': {
      const equipped = build.cores[key];
      return equipped ? cores[equipped] : '비어 있음';
    }
    case 'forgeWhite':
    case 'forgeBlack':
      return '+' + build.saber;
    case 'chip':
      return build.split ? '갈래빛' : '비어 있음';
    default:
      return String(build.stats[key]);
  }
}

const decimal = (n: number) => String(Math.round(n * 100) / 100);
const percent = (n: number) => decimal(n * 100) + '%';
type Effect = (stats: ReturnType<typeof attributes>) => string;
function effects(before: Build, after: Build, key: Stat | 'forge') {
  const a = attributes(before),
    b = attributes(after);
  const diff = (label: string, read: Effect) => line(label, read(a) + ' → ' + read(b));
  const melee = () => diff('근접 위력', (s) => percent(s.melee));
  switch (key) {
    case 'vit':
      return [diff('최대 체력', (s) => String(s.maxHp)), diff('회복량', (s) => String(s.heal))];
    case 'end':
      return [
        diff('최대 기력', (s) => String(s.maxStamina)),
        diff('초당 회복', (s) => decimal(stamina.recoveryPerSecond * s.regen)),
      ];
    case 'str':
      return [melee(), diff('강인도 피해', (s) => percent(s.poise))];
    case 'res':
      return [
        diff('흡수 효율', (s) => percent(s.absorption)),
        diff('유도탄 위력', (s) => percent(s.homing)),
        diff('전환 시 기력 회복', (s) => String(offense.rhythmStamina + s.rhythm)),
      ];
    case 'pol':
      return [
        diff('반대 색 피해', (s) => decimal(2 + s.oppositeBonus) + '배'),
        diff('완벽 흡수 보너스', (s) => '+' + s.perfectBonus),
      ];
    case 'forge':
      return [melee(), diff('흡수 소모량', (s) => percent(s.stability))];
  }
}

function corePreview(before: Build, after: Build) {
  const table = document.createElement('table');
  table.className = 'core-preview';
  const header = table.createTHead().insertRow();
  for (const label of ['빛씨', '현재', 'Enter 적용 후']) {
    const heading = document.createElement('th');
    heading.scope = 'col';
    heading.textContent = label;
    header.append(heading);
  }
  const body = table.createTBody();
  for (const slot of ['white', 'black'] as const) {
    const row = body.insertRow();
    const blade = document.createElement('th');
    blade.scope = 'row';
    blade.textContent = slot === 'white' ? '흰칼' : '검은칼';
    row.append(blade);
    row.insertCell().textContent = value(before, slot);
    const result = row.insertCell();
    if (before.cores[slot] === after.cores[slot]) {
      result.textContent = '유지';
    } else {
      result.className = 'changed';
      result.textContent = '→ ' + value(after, slot);
    }
  }
  return table;
}

function preview(world: World, key: ShrineRow, list: HTMLElement) {
  const data = world.campaign!.data;
  const { build } = data;
  const required = (label: string, cost: number, stock: number) => {
    const price = line(
      '필요한 ' + label,
      String(cost) + (stock < cost ? '  ·  ' + (cost - stock) + ' 부족' : ''),
    );
    price.className = stock < cost ? 'shortfall' : 'price';
    return price;
  };
  switch (key) {
    case 'forgeWhite':
    case 'forgeBlack': {
      if (build.saber >= 10) return [line('최대 강화에 도달했습니다.')];
      const white = key === 'forgeWhite';
      return [
        line('흑·백 공용 빛칼', '+' + build.saber + ' → +' + (build.saber + 1)),
        ...effects(build, { ...build, saber: build.saber + 1 }, 'forge'),
        required(
          white ? '흰 결정' : '검은 결정',
          forgeCost(build.saber),
          white ? build.crystals.white : build.crystals.black,
        ),
      ];
    }
    case 'white':
    case 'black': {
      const change = previewCoreChange(data, key);
      if (!change) return [line('선돌지기를 쓰러뜨리면 지킴빛씨를 얻습니다.')];
      list.append(corePreview(build, change.next));
      const descriptions = document.createElement('ul');
      descriptions.setAttribute('aria-label', '보유한 빛씨의 효과');
      for (const core of change.owned) {
        const effect = document.createElement('li');
        effect.textContent = coreDescriptions[core];
        if (core === change.next.cores[key]) effect.className = 'next-core';
        descriptions.append(effect);
      }
      return [
        descriptions,
        line('Enter로 빛씨를 바꾸거나 뺍니다. 다른 칼에 꽂힌 빛씨는 이쪽으로 옮깁니다.'),
      ];
    }
    case 'chip':
      return [
        line(
          unlocked(data).eclipse
            ? '갈래빛 · 해방 게이지가 20 이상이면 절반만 씁니다. 쓴 양의 110%만큼 위력을 냅니다.'
            : '그늘바람을 쓰러뜨리면 갈래빛을 얻습니다.',
        ),
      ];
    default: {
      const cost = levelCost(build.stats);
      const next = levelUp(build, key, cost);
      return next
        ? [
            line('능력치', build.stats[key] + ' → ' + next.build.stats[key]),
            ...effects(build, next.build, key),
            required('울림', cost, world.rewards.resonance),
          ]
        : [line('최대 능력치에 도달했습니다.')];
    }
  }
}

export function createShrineMenu(world: World, hud: HTMLElement, panel: HTMLElement) {
  const campaign = world.campaign;
  if (!campaign) return;
  let previousBuild: Build | undefined;
  let previousDifficulty = campaign.practiceDifficulty;
  let previousDuel: number | null = null;
  let previousMap: number | null = null;
  let previousCursor = -1;
  let previousMessage = '';
  return () => {
    if (!campaign.menu) {
      if (!panel.hidden) {
        panel.hidden = true;
        hud.classList.remove('resting');
        previousBuild = undefined;
      }
      return;
    }
    const {
      cursor,
      message,
      data: { build },
    } = campaign;
    if (
      previousDifficulty === campaign.practiceDifficulty &&
      previousDuel === campaign.practiceIndex &&
      previousMap === campaign.mapIndex &&
      previousBuild === build &&
      previousCursor === cursor &&
      previousMessage === message
    )
      return;
    previousBuild = build;
    previousDifficulty = campaign.practiceDifficulty;
    previousDuel = campaign.practiceIndex;
    previousMap = campaign.mapIndex;
    previousCursor = cursor;
    previousMessage = message;
    panel.hidden = false;
    hud.classList.add('resting');
    const heading = document.createElement('header');
    heading.append(
      line(
        world.field!.current.name +
          '  ·  비석 · ' +
          difficultyNames[campaign.data.rating.difficulty],
      ),
      line('레벨', String(level(build.stats))),
    );
    const stock = document.createElement('aside');
    stock.append(
      line('울림', String(world.rewards.resonance)),
      line('흰 결정', String(build.crystals.white)),
      line('검은 결정', String(build.crystals.black)),
    );
    const list = document.createElement('section');
    if (campaign.practiceIndex !== null) {
      const index = campaign.practiceIndex;
      const selected = duels[index]!;
      list.className = 'duels';
      duels.forEach(({ stageId, name }, i) => {
        const item = line(name.split(' · ').at(-1)!, '제' + stageId + '장');
        if (i === index) item.setAttribute('aria-current', 'true');
        list.append(item);
      });
      const detail = document.createElement('article');
      const title = document.createElement('h2');
      title.textContent = selected.name;
      detail.append(
        line(
          '결투 연습  ·  ' + chapterNames[selected.stageId - 1],
          index + 1 + ' / ' + duels.length,
        ),
        title,
        line('현재 장비로 결투합니다. 보상은 없으며 회복 충전과 메아리는 본편에 그대로 남습니다.'),
        line('← → 연습 난이도　' + difficultyNames[campaign.practiceDifficulty]),
        line('전투 중 Q를 누르면 이 비석으로 돌아옵니다.'),
      );
      const footer = document.createElement('footer');
      footer.append(line('↑ ↓  선택      Enter  연습 시작      Q  돌아가기'));
      panel.replaceChildren(heading, stock, list, detail, footer);
      list.children[index]?.scrollIntoView({ block: 'nearest' });
      return;
    }
    if (campaign.mapIndex !== null) {
      const labels = { entrance: '입구', midpoint: '중간', threshold: '문 앞' };
      const locations = campaign.destinations;
      locations.forEach(({ stageId, checkpoint }, i) => {
        const item = line(chapterNames[stageId - 1]!, labels[checkpoint]);
        if (i === campaign.mapIndex) item.setAttribute('aria-current', 'true');
        list.append(item);
      });
      const detail = document.createElement('article'),
        footer = document.createElement('footer');
      const { echo } = campaign.data;
      detail.append(line('비석 이동'), line('도착한 곳에서 휴식합니다.'));
      if (echo)
        detail.append(
          line('메아리 · ' + chapterNames[(echo.stageId ?? 1) - 1], String(echo.amount)),
        );
      footer.append(line('↑ ↓  선택      Enter  이동      Tab  돌아가기'));
      panel.replaceChildren(heading, stock, list, detail, footer);
      list.children[campaign.mapIndex]?.scrollIntoView({ block: 'nearest' });
      return;
    }
    rows.forEach((key, index) => {
      const item = line(names[key], value(build, key));
      if (cursor === index) item.setAttribute('aria-current', 'true');
      list.append(item);
    });
    const detail = document.createElement('article');
    const selected = rows[cursor]!;
    const title = document.createElement('h2');
    title.textContent = names[selected];
    detail.append(title, ...preview(world, selected, list));
    const footer = document.createElement('footer');
    const replay =
      (campaign.data.bosses.eclipse ? '      R  출구' : '') +
      (campaign.data.completions ? '    C 엔딩   H 연습' : '');
    footer.append(
      line(message),
      line('↑↓ 선택　Enter 적용　E 난이도　Tab 이동　Q 떠나기' + replay),
    );
    panel.replaceChildren(heading, stock, list, detail, footer);
  };
}
