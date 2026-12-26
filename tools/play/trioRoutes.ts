export interface Route {
  source: string;
  start: number;
  trio: number[];
  down?: number;
  images: number[];
  // G12에서 이 장면에 나타난 코어와 기사 부위별 겹침 횟수.
  baseline:
    | {
        frames: number;
        tipOff: number;
        points: number;
        face: number;
        blade: number;
        near: number;
        half: number;
        // 전환 순간의 실제 이동량을 경로별로 기록한다. m 단위, 소수점 여섯째 자리에서 올림.
        headStep: number;
        tipStep: number;
      }
    | {
        retry: true;
        mixed: number[];
        frames: number;
        active: number;
        tipOff: number;
        tipStep: number;
        half: number;
      };
}
// 사망 후 재도전부터 재접속까지 재생한다. 세 번째 경로에는 2단계 추가 소환이 있다.
const trials: Route[] = [
  {
    source: 'trial-retry-2',
    start: 1,
    trio: [],
    images: [],
    baseline: {
      retry: true,
      mixed: [],
      frames: 0,
      active: 452,
      tipOff: 0,
      tipStep: 4.583769,
      half: 0,
    },
  },
  {
    source: 'trial-2-melee',
    start: 1,
    trio: [596],
    down: 3353,
    images: [],
    baseline: {
      retry: true,
      mixed: [],
      frames: 1904,
      active: 3328,
      tipOff: 2,
      tipStep: 4.584015,
      half: 56,
    },
  },
  {
    source: 'trial-2-range',
    start: 1,
    trio: [596, 3119, 4697],
    down: 4945,
    images: [],
    baseline: {
      retry: true,
      mixed: [4697],
      frames: 3622,
      active: 4920,
      tipOff: 0,
      tipStep: 4.627836,
      half: 190,
    },
  },
];
export const paths: Route[] = process.argv.includes('--trials')
  ? trials
  : process.argv.includes('--cross')
    ? [
        {
          source: 'episode-1-4',
          start: 8822,
          trio: [9417],
          baseline: {
            frames: 1434,
            tipOff: 0,
            points: 3497,
            face: 174,
            blade: 368,
            near: 100,
            half: 53,
            headStep: 1.293644,
            tipStep: 4.584087,
          },
          down: 10851,
          images: [9417, 9682, 9742, 9953, 9959, 9974, 10727],
        },
        {
          source: 'episode-1-4-side',
          start: 9000,
          trio: [9595],
          baseline: {
            frames: 1434,
            tipOff: 0,
            points: 3496,
            face: 182,
            blade: 373,
            near: 94,
            half: 43,
            headStep: 1.29518,
            tipStep: 4.583731,
          },
          down: 11029,
          images: [9595, 9860, 9920, 10131, 10137, 10152, 10905],
        },
      ]
    : [
        {
          source: 'tools/play/scenarios/saber-eclipse.json',
          start: 707,
          trio: [1071],
          baseline: {
            frames: 618,
            tipOff: 30,
            points: 1713,
            face: 0,
            blade: 0,
            near: 0,
            half: 0,
            headStep: 1.298614,
            tipStep: 4.583769,
          },
          images: [1071, 1166, 1204, 1242, 1336, 1618, 1628, 1634, 1670],
        },
        {
          source: 'episode-1-2026',
          start: 8687,
          trio: [9282],
          baseline: {
            frames: 1434,
            tipOff: 0,
            points: 3497,
            face: 173,
            blade: 362,
            near: 95,
            half: 47,
            headStep: 1.295163,
            tipStep: 4.583787,
          },
          down: 10716,
          images: [9282, 9439, 9547, 9651, 9818, 9824, 9839, 10592],
        },
        {
          source: 'episode-1-2026-side',
          start: 9162,
          trio: [9757],
          baseline: {
            frames: 1434,
            tipOff: 0,
            points: 3497,
            face: 177,
            blade: 354,
            near: 96,
            half: 33,
            headStep: 1.293232,
            tipStep: 4.583636,
          },
          down: 11191,
          images: [9757, 9914, 10084, 10126, 10314],
        },
      ];
