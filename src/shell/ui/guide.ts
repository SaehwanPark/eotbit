import { movement } from '../../domain/combat/constants';
import type { Controls } from '../../simulation/controls';
import './guide.css';

export function connectGuide(input: Controls, pause?: () => void) {
  const guide = document.querySelector<HTMLDialogElement>('#guide')!;
  guide.querySelector('#guide-dodge-cost')!.textContent = String(movement.dodgeCost);
  const content = guide.querySelector('article')!;
  const notices = guide.querySelector('details')!;
  // 모달 안에서 쓰는 Tab, Enter, Esc가 록온이나 비석 메뉴에 전달되지 않게 한다.
  window.addEventListener(
    'keydown',
    (event) => {
      if (guide.open && event.code !== 'KeyM' && event.code !== 'KeyN')
        event.stopImmediatePropagation();
      if (event.code !== 'KeyI' || event.repeat || event.altKey || event.metaKey || event.ctrlKey)
        return;
      event.preventDefault();
      input.clear();
      if (guide.open) {
        guide.close();
      } else {
        pause?.();
        notices.open = false;
        guide.showModal();
        content.scrollTop = 0;
      }
    },
    true,
  );
  return guide;
}
