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
  let shown = false;
  return () => {
    if (c.opening !== shown) {
      shown = c.opening;
      panel.hidden = !shown;
      hud.classList.toggle('reading', shown);
    }
    if (c.opening) {
      const t = world.tick;
      const preface = chapter === 1 && t < 218;
      const age = t - (chapter === 1 ? 218 : 0);
      const lines = preface ? prologue : titles[chapter];
      show(number, '제 ' + chapter + ' 장', age - 8);
      show(name, title, age - 28);
      show(first, lines[0], preface ? Math.min(t - 12, 218 - t) : age - 80);
      show(second, lines[1], preface ? Math.min(t - 73, 218 - t) : age - 143);
      panel.style.opacity = String(Math.min(1, (openingTicks - t) / 66));
    }
    if (c.data.ending) {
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
