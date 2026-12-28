// Count only completed parts of the scene. Fetching the entry module,
// acquiring pointer lock and submitting the first frame have no known total.
const parts = ['그래픽', '지형', '검사', '적과 탄막', '조명'] as const;
export type ScenePart = (typeof parts)[number];

export function createLoading() {
  const panel = document.getElementById('loading')!;
  const game = document.getElementById('game')!;
  const track = document.getElementById('load-track')!;
  const message = document.getElementById('load-message')!;
  const finished = new Set<ScenePart>();
  let played = false;

  function wait(label: string) {
    panel.hidden = false;
    message.textContent = label;
    track.removeAttribute('aria-valuenow');
    track.removeAttribute('aria-valuemax');
    track.style.removeProperty('--fraction');
  }

  function completed(part: ScenePart) {
    finished.add(part);
    const next = parts.find((item) => !finished.has(item));
    if (!next) return wait('첫 장면을 그리는 중');
    track.setAttribute('aria-valuemax', String(parts.length));
    track.setAttribute('aria-valuenow', String(finished.size));
    track.style.setProperty('--fraction', String(finished.size / parts.length));
    message.textContent = `${next} 준비 중　·　${finished.size}/${parts.length} 완료`;
  }

  function ready(playing = false) {
    if (panel.hidden || track.hidden) return;
    played ||= playing;
    panel.hidden = true;
    game.inert = false;
  }

  // A second confirmation must not reach the menu behind the loading panel.
  window.addEventListener(
    'keydown',
    (event) => {
      if (!panel.hidden && !track.hidden && !event.metaKey && !event.ctrlKey && !event.altKey)
        event.stopImmediatePropagation();
    },
    true,
  );

  return {
    wait,
    completed,
    ready,
    entering() {
      if (!played) wait('시점을 잠그고 첫 장면을 여는 중');
    },
  };
}
