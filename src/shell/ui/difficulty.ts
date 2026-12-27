import { changeRating, difficulties, type Difficulty } from '../../domain/progression/difficulty';
import type { Campaign } from '../../simulation/field/campaign';

export const names: Record<Difficulty, string> = { easy: '쉬움', normal: '보통', hard: '어려움' };
const details = {
  easy: '검술과 모험에 집중하세요. 해방 없이도 마지막 결투를 끝낼 수 있습니다.',
  normal: '쓰러진 적이 반격합니다. 탄과 같은 색으로 흡수해 모은 힘을 해방하세요.',
  hard: '증원과 새 보스 연계에 대비하세요. 적과 반대 색의 칼로 베면 더 강합니다.',
};

export function difficultyPanel(c: Campaign, hud: HTMLElement) {
  const panel = document.createElement('section');
  panel.id = 'difficulty';
  panel.hidden = true;
  hud.append(panel);
  let last = '';
  return () => {
    panel.hidden = !c.choice;
    if (!c.choice) {
      last = '';
      return;
    }
    const key = c.choice + c.candidate;
    if (key === last) return;
    last = key;
    const title = document.createElement('small'),
      heading = document.createElement('h2'),
      note = document.createElement('p'),
      keys = document.createElement('footer');
    title.textContent = '엇빛　 /　 저물지 않는 해';
    heading.textContent = c.choice === 'start' ? '난이도 선택' : '난이도 변경';
    panel.replaceChildren(title, heading);
    for (const value of difficulties) {
      const item = document.createElement('div'),
        label = document.createElement('b');
      label.textContent = names[value] + (value === 'normal' ? ' · 추천' : '');
      item.append(label, details[value]);
      item.setAttribute('aria-current', String(value === c.candidate));
      panel.append(item);
    }
    const { best, lowest } = changeRating(c.data.rating, c.candidate);
    note.textContent =
      c.choice === 'start'
        ? '비석에서 변경할 수 있습니다. 이번 회차의 가장 낮은 난이도로 완주를 인정합니다.'
        : '변경 후 완주 인정　' +
          names[lowest] +
          '　 /　 역대 최고　' +
          (best ? names[best] : '기록 없음');
    keys.textContent =
      '↑ ↓  선택　　 Enter · A  확정　　 Q · B  ' +
      (c.choice === 'start' ? '추천으로 되돌리기' : '취소');
    panel.append(note, keys);
  };
}
