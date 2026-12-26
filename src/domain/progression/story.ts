import type { Chapter } from './episode';
export const prologue = [
  '어느 날부터 해가 지지 않았다.',
  '처음 며칠은 누구도 그것을 불길하게 여기지 않았다.',
];
export const titles: Record<Chapter, readonly [string, string]> = {
  1: ['해가 지지 않은 지 열이틀째.', '마을에서는 아직도 저녁 종을 쳤다.'],
  2: ['밀물이 멎었다.', '뱃사람들은 드러난 바닥을 걸어 집으로 돌아갔다.'],
  3: ['광부들은 땅속에서 밤을 보았다.', '그 뒤로는 아무도 지상에서 잠들지 않았다.'],
  4: ['눈 위에 발자국은 남았다.', '그림자는 남지 않았다.'],
  5: ['왕은 백성에게 영원한 낮을 약속했다.', '그 약속만은 지켜졌다.'],
  6: ['먼저 이곳에 오른 이들이 있었다.', '그들의 칼은 모두 같은 곳을 향하고 있었다.'],
  7: ['이곳에서 낮과 밤을 갈랐다.', '칼자국은 아직 아물지 않았다.'],
};
export const openingTicks = 540;
export const sunsetSilence = 211;
export const sunsetTicks = 390;
export const nightDistance = 16;
export const finaleTicks = 780;
