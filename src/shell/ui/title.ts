import { chapterNames } from '../../domain/progression/episode';
import { level } from '../../domain/progression/growth';
import type { Journey } from '../../domain/progression/journey';
import { names as difficultyNames } from './difficulty';

declare const __EOTBIT_BUILD__: string | null;

export const skipTitleKey = 'eotbit.skipTitle';
export type SkipTitleMode = '1' | 'new' | null;

export function consumeSkipTitle(): SkipTitleMode {
  try {
    const mode = sessionStorage.getItem(skipTitleKey);
    sessionStorage.removeItem(skipTitleKey);
    if (mode === '1' || mode === 'new') return mode;
    return null;
  } catch {
    return null;
  }
}

export function setSkipTitle(mode: '1' | 'new') {
  try {
    sessionStorage.setItem(skipTitleKey, mode);
  } catch {
    /* 저장소를 쓸 수 없는 환경에서는 기본 동작으로 진행한다. */
  }
}

type Action = 'continue' | 'new' | 'training' | 'confirmNew' | 'cancelNew';

type TitleMenuOptions = {
  root: HTMLElement;
  saved: Journey | undefined;
  guideOpen: () => boolean;
  onContinue: () => void;
  onNewGame: (replaceExisting: boolean) => void;
  onTraining: () => void;
};

function describeSave(saved: Journey) {
  const chapter = chapterNames[saved.stageId - 1] ?? `제${saved.stageId}장`;
  const difficulty = difficultyNames[saved.rating.difficulty];
  return `제${saved.stageId}장 · ${chapter} · ${difficulty} · 레벨 ${level(saved.build.stats)}`;
}

export function createTitleMenu(options: TitleMenuOptions) {
  const { root, saved, guideOpen, onContinue, onNewGame, onTraining } = options;
  const panel = document.createElement('section');
  panel.id = 'title-menu';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-labelledby', 'title-heading');
  root.append(panel);

  // Move the initial label into the menu so later transitions leave it hidden.
  const build = document.getElementById('build-label')!;
  if (__EOTBIT_BUILD__) build.textContent = __EOTBIT_BUILD__;

  let open = true;
  let confirming = false;
  let cursor = 0;

  const choices = (): { action: Action; label: string; note?: string }[] =>
    confirming
      ? [
          { action: 'confirmNew', label: '새 게임 시작', note: '기존 저장 기록이 덮어씌워집니다' },
          { action: 'cancelNew', label: '돌아가기' },
        ]
      : [
          ...(saved ? [{ action: 'continue' as const, label: '계속하기' }] : []),
          { action: 'new', label: '새 게임' },
          { action: 'training', label: '훈련장' },
        ];

  function close() {
    open = false;
    panel.hidden = true;
    root.classList.remove('title');
    window.removeEventListener('keydown', onKeyDown, true);
  }

  function trigger(action: Action) {
    if (!open) return;
    switch (action) {
      case 'continue':
        close();
        onContinue();
        return;
      case 'new':
        if (saved) {
          confirming = true;
          cursor = 1;
          render();
          return;
        }
        close();
        onNewGame(false);
        return;
      case 'confirmNew':
        close();
        onNewGame(true);
        return;
      case 'cancelNew':
        confirming = false;
        cursor = saved ? 1 : 0;
        render();
        return;
      case 'training':
        close();
        onTraining();
        return;
    }
  }

  function render() {
    const items = choices();
    if (cursor >= items.length) cursor = items.length - 1;
    if (cursor < 0) cursor = 0;

    const crest = document.createElement('img');
    crest.src = '/crest.svg';
    crest.alt = '';
    const subtitle = document.createElement('small');
    subtitle.textContent = 'EPISODE I · 저물지 않는 해';
    const heading = document.createElement('h1');
    heading.id = 'title-heading';
    heading.textContent = '엇빛';

    const summary = document.createElement('p');
    summary.className = confirming ? 'title-warning' : 'title-summary';
    summary.textContent = confirming
      ? '새 게임을 시작하면 기존 저장 기록을 잃게 됩니다.\n난이도를 확정하기 전까지는 기존 기록이 유지됩니다.'
      : saved
        ? describeSave(saved)
        : '저장된 기록이 없습니다.';

    const nav = document.createElement('div');
    nav.className = 'title-actions';
    items.forEach((item, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset['action'] = item.action;
      button.setAttribute('aria-current', String(index === cursor));
      const label = document.createElement('b');
      label.textContent = item.label;
      button.append(label);
      if (item.note) {
        const note = document.createElement('span');
        note.textContent = item.note;
        button.append(note);
      }
      button.addEventListener('pointerenter', () => {
        if (cursor === index) return;
        cursor = index;
        for (const [i, child] of Array.from(nav.children).entries())
          child.setAttribute('aria-current', String(i === cursor));
      });
      button.addEventListener('click', () => trigger(item.action));
      nav.append(button);
    });

    const footer = document.createElement('footer');
    footer.textContent = confirming
      ? '↑ ↓  선택　　Enter  확정　　Q · Esc  취소'
      : '↑ ↓  선택　　Enter  확인　　I  도움말';

    panel.replaceChildren(crest, subtitle, heading, summary, nav, footer, build);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (!open || guideOpen()) return;
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.code === 'KeyI' || event.code === 'KeyM' || event.code === 'KeyN') return;
    const items = choices();
    if (event.code === 'ArrowUp' || event.code === 'KeyW') {
      event.preventDefault();
      event.stopImmediatePropagation();
      cursor = (cursor + items.length - 1) % items.length;
      render();
    } else if (event.code === 'ArrowDown' || event.code === 'KeyS') {
      event.preventDefault();
      event.stopImmediatePropagation();
      cursor = (cursor + 1) % items.length;
      render();
    } else if (event.code === 'Enter' || event.code === 'Space') {
      event.preventDefault();
      event.stopImmediatePropagation();
      trigger(items[cursor]!.action);
    } else if (confirming && (event.code === 'Escape' || event.code === 'KeyQ')) {
      event.preventDefault();
      event.stopImmediatePropagation();
      trigger('cancelNew');
    } else {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }

  root.classList.add('title');
  render();
  window.addEventListener('keydown', onKeyDown, true);

  return {
    get open() {
      return open;
    },
    close,
  };
}
