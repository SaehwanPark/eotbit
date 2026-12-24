// 바로 앞 장의 격파 보상과 이번 장의 중보스·일반 적으로 문 앞에서 강화한다.
// 일몰은 다음 결투만 열고 마지막 울림은 첫밤에게서 받는다.
const payouts = [
  { field: 1, keeper: 720, ruler: 1500 },
  { field: 1.5, keeper: 10700, ruler: 9600 },
  { field: 2, keeper: 21000, ruler: 18700 },
  { field: 3, keeper: 37000, ruler: 34000 },
  { field: 4, keeper: 54200, ruler: 50500 },
  { field: 5, keeper: 78400, ruler: 70900 },
  { field: 6, keeper: 104000, ruler: 0 },
] as const;

export function payout(stage: number) {
  const entry = payouts[stage - 1];
  if (!entry) throw new RangeError('지원하지 않는 장입니다.');
  return entry;
}
