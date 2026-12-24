import { difficultyPanel, names } from './difficulty';
import { aftermath, rulers } from '../../domain/progression/chapters';
import { chapterNames } from '../../domain/progression/episode';
import { prologue, titles, openingTicks } from '../../domain/progression/story';
import { lastPlayable } from '../../domain/progression/travel';
import type { World } from '../../simulation/worldRuntime';

export function createStory(world: World, hud: HTMLElement, ending: HTMLElement) {
  const c = world.campaign;
  if (!c) return;
  const chapter = c.data.stageId;
  const title = chapterNames[chapter - 1]!;
  document.title = '엇빛 · ' + title;
  hud.querySelector('h1')!.textContent = title;
  document.querySelector('canvas')?.setAttribute('aria-label', title);
  ending.querySelector('small')!.textContent = '제' + chapter + '장 · ' + title;
  ending.querySelector('h2')!.textContent =
    chapter === 1 ? '가려진 해가 다시 뜨다' : rulers[chapter - 1] + ' 격파';
  ending.querySelector('p')!.textContent = aftermath[chapter - 1]!;
  if (chapter > 1)
    ending.querySelector('.spoils')!.textContent =
      ['', '물결', '불돌', '서리', '금', '별', '새벽'][chapter - 1] + '빛씨';
  const panel = document.createElement('section');
  panel.id = 'chapter';
  panel.hidden = true;
  const number = document.createElement('small'),
    name = document.createElement('h1'),
    first = document.createElement('p'),
    second = document.createElement('p'),
    skip = document.createElement('footer');
  skip.textContent = 'Enter　건너뛰기';
  panel.append(number, name, first, second, skip);
  hud.append(panel);
  const show = (element: HTMLElement, value: string, age: number) => {
    if (element.textContent !== value) element.textContent = value;
    element.style.opacity = String(Math.min(1, Math.max(0, age / 32)));
  };
  const words = document.createElement('section');
  words.id = 'epilogue';
  const verse = document.createElement('p'),
    prompt = document.createElement('small');
  words.append(verse, prompt);
  words.hidden = true;
  hud.append(words);
  const showDifficulty = difficultyPanel(c, hud);
  let shown = false;
  return () => {
    showDifficulty();
    const location = hud.querySelector('h1')!;
    const caption = title + ' · ' + names[c.data.rating.difficulty];
    if (location.textContent !== caption) location.textContent = caption;
    const playing = c.finaleAt !== null || c.sunsetAt !== null;
    words.hidden = !playing;
    hud.classList.toggle('cinematic', playing);
    if (c.finaleAt !== null) {
      const t = world.tick - c.finaleAt;
      const [from, to, text] =
        t < 242
          ? ([0, 242, '그날 밤, 사람들은 오래 잠들었다.'] as const)
          : t < 468
            ? ([242, 468, '아침이 되어서는\n누구도 해가 뜨는 것을 보러 나오지 않았다.'] as const)
            : t < 642
              ? ([504, 642, '다들 늦잠을 잤으므로.'] as const)
              : ([642, 780, '엇빛 · EPISODE I — END'] as const);
      show(verse, text, Math.min(t - from, to - t));
      prompt.textContent = 'Enter　건너뛰기';
    } else if (c.sunsetAt !== null) {
      const t = world.tick - c.sunsetAt;
      show(
        verse,
        t < 211 ? '밤이 돌아왔다.' : '밤과 함께 돌아온 것이 있었다.',
        t < 211 ? Math.min(t - 83, 211 - t) : Math.min(t - 224, 390 - t),
      );
      prompt.textContent = '';
    }
    if (c.opening !== shown) {
      shown = c.opening;
      panel.hidden = !shown;
      hud.classList.toggle('reading', shown);
    }
    if (c.opening) {
      const t = world.tick - c.openingAt;
      const preface = chapter === 1 && t < 218;
      const age = t - (chapter === 1 ? 218 : 0);
      const lines = preface ? prologue : titles[chapter];
      show(number, '제 ' + chapter + ' 장', age - 8);
      show(name, title, age - 28);
      show(first, lines[0], preface ? Math.min(t - 12, 218 - t) : age - 80);
      show(second, lines[1], preface ? Math.min(t - 73, 218 - t) : age - 143);
      panel.style.opacity = String(Math.min(1, (openingTicks - t) / 66));
    }
    if (c.data.ending && chapter === 7) {
      ending.querySelector('small')!.textContent = '엇빛 · EPISODE I — END';
      const confirm = c.confirmingRun;
      ending.querySelector('h2')!.textContent = confirm
        ? '새 회차를 시작할까요?'
        : '저물지 않는 해';
      ending.querySelector('p')!.textContent = confirm
        ? '같은 시드로 다시 시작합니다.　↑ ↓ 난이도　' + names[c.candidate]
        : '해가 뜨기 전의 것 · 첫밤 격파';
      ending.querySelector('.spoils')!.textContent = confirm
        ? '성장 · 장비 · 보유 자원 · 누적 완주 유지'
        : '새벽빛씨';
      ending.querySelector('p:last-of-type')!.textContent = confirm
        ? '메아리와 모든 장의 비석, 봉인, 보스 기록은 사라집니다.'
        : '완주 ' +
          c.data.completions +
          '회 · 역대 최고 ' +
          (c.data.rating.best ? names[c.data.rating.best] : '기록 없음');
      ending.querySelector('footer')!.textContent = confirm
        ? 'Enter　시작 확정　　　Q　취소'
        : 'Enter　새 회차　　　Q　비석 복귀';
      ending.querySelector('small:last-of-type')!.textContent = confirm
        ? '확정하면 이전 회차로 돌아갈 수 없습니다.'
        : '비석에서 C로 엔딩을 다시 볼 수 있습니다.';
    } else if (c.data.ending) {
      const next = chapterNames.at(chapter);
      const enter = chapter < lastPlayable;
      const enterHint = enter ? 'Enter　' + next + '로 이동　　　' : '';
      ending.querySelector('footer')!.textContent = enterHint + 'Q　비석 복귀';
      ending.querySelector('small:last-of-type')!.textContent = enter
        ? '비석에서 이전 장으로 돌아올 수 있습니다.'
        : '다음 지역은 준비 중입니다.';
      ending.querySelector('p:last-of-type')!.textContent = enter
        ? next + '로 가는 길이 열렸습니다.'
        : '';
    }
  };
}
